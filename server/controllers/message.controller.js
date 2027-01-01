import { isValidObjectId, Types } from "mongoose";
import Message from "../models/message.model.js";
import { memberChat } from "../services/chat.service.js";
import { assertCanMessage, createMessage, memberRooms } from "../services/message.service.js";
import { removeFromCloudinary } from "../services/upload.service.js";
import { handleError, httpError } from "../utils/errors.js";

const findMessage = async (id) => {
    const message = isValidObjectId(id) && await Message.findOne({ _id: id, isDeleted: false, type: { $ne: "system" } }).select("+fileId");

    if (!message) {
        throw httpError(404, "Message not found.");
    }

    return message;
};

const broadcastUpdate = async (req, chat, message) => {
    await message.populate("sender", "name avatar");

    const data = message.toObject();
    delete data.fileId;

    req.app.get("io").to(memberRooms(chat)).emit("message_updated", data);

    return data;
};

// message history controller
// api/message/:chatId?before=
export const getMessages = async (req, res) => {
    try {
        const chat = await memberChat(req.params.chatId, req.user.id);
        const limit = 30;
        const filter = { chatId: chat._id, deletedFor: { $ne: req.user.id } };

        if (req.query.before) {
            const before = new Date(String(req.query.before));

            if (Number.isNaN(before.getTime())) {
                throw httpError(400, "Invalid date.");
            }

            filter.createdAt = { $lt: before };
        }

        const list = await Message.find(filter)
            .sort({ createdAt: -1 })
            .limit(limit + 1)
            .select("+importantBy")
            .populate("sender", "name avatar")
            .lean();

        return res.status(200).json({
            success: true,
            message: "Messages found.",
            hasMore: list.length > limit,
            messages: list.slice(0, limit).reverse().map(({ importantBy = [], fileId, ...item }) =>
                ({ ...item, important: importantBy.some((id) => String(id) === req.user.id) })),
        });
    } catch (error) {
        return handleError(res, error);
    }
};

// send message controller (text or file)
// api/message
export const sendMessage = async (req, res) => {
    try {
        const data = await createMessage(req.app.get("io"), req.user.id, req.body, req.file);

        return res.status(201).json({ success: true, message: "Message sent.", data });
    } catch (error) {
        return handleError(res, error);
    }
};

// edit message controller
// api/message/:id
export const editMessage = async (req, res) => {
    try {
        const message = await findMessage(req.params.id);
        const chat = await memberChat(message.chatId, req.user.id);

        if (String(message.sender) !== req.user.id) {
            throw httpError(403, "You can only edit your own messages.");
        }

        const content = String(req.body?.content || "").trim();

        if (!content || content.length > 4000) {
            throw httpError(400, "Message must have 1 to 4000 characters.");
        }

        await assertCanMessage(chat, req.user.id);

        message.set({ content, isEdited: true });
        await message.save();

        return res.status(200).json({ success: true, message: "Message updated.", data: await broadcastUpdate(req, chat, message) });
    } catch (error) {
        return handleError(res, error);
    }
};

// delete message controller
// api/message/:id
export const deleteMessage = async (req, res) => {
    try {
        const message = await findMessage(req.params.id);
        const chat = await memberChat(message.chatId, req.user.id);
        const isAdmin = chat.isGroup && chat.admins.some((id) => String(id) === req.user.id);

        if (String(message.sender) !== req.user.id && !isAdmin) {
            throw httpError(403, "You can't delete this message.");
        }

        const { fileId } = message;

        message.set({ content: "", type: "text", fileUrl: undefined, fileName: undefined, fileId: undefined, reactions: [], isDeleted: true });
        await message.save();
        await removeFromCloudinary(fileId);

        return res.status(200).json({ success: true, message: "Message deleted.", data: await broadcastUpdate(req, chat, message) });
    } catch (error) {
        return handleError(res, error);
    }
};

// react to message controller
// api/message/:id/reaction
export const reactToMessage = async (req, res) => {
    try {
        const emoji = req.body?.emoji;

        if (typeof emoji !== "string" || !/^\p{RGI_Emoji}$/v.test(emoji)) {
            throw httpError(400, "Choose one emoji.");
        }

        const message = await findMessage(req.params.id);
        const chat = await memberChat(message.chatId, req.user.id);

        await assertCanMessage(chat, req.user.id);

        const me = new Types.ObjectId(req.user.id);
        const current = { $ifNull: ["$reactions", []] };

        // a single update, so two people reacting together cannot overwrite each other
        const updated = await Message.findOneAndUpdate(
            { _id: message._id, isDeleted: false },
            [{
                $set: {
                    reactions: {
                        $concatArrays: [
                            { $filter: { input: current, cond: { $ne: ["$$this.user", me] } } },
                            // the same emoji again removes it, a different one replaces it
                            { $cond: [{ $in: [{ user: me, emoji }, current] }, [], [{ user: me, emoji }]] }
                        ]
                    }
                }
            }],
            { returnDocument: "after", updatePipeline: true, timestamps: false }
        );

        if (!updated) {
            throw httpError(404, "Message not found.");
        }

        return res.status(200).json({ success: true, message: "Reaction saved.", data: await broadcastUpdate(req, chat, updated) });
    } catch (error) {
        return handleError(res, error);
    }
};

// mark or unmark as important (private to me)
// api/message/:id/important
export const toggleImportant = async (req, res) => {
    try {
        const found = await findMessage(req.params.id);
        const chat = await memberChat(found.chatId, req.user.id);
        const important = !(await Message.exists({ _id: found._id, importantBy: req.user.id }));

        await Message.updateOne(
            { _id: found._id },
            important ? { $addToSet: { importantBy: req.user.id } } : { $pull: { importantBy: req.user.id } },
            { timestamps: false }
        );

        req.app.get("io").to(req.user.id).emit("message_important", { chatId: chat.id, messageId: found.id, important });

        return res.status(200).json({ success: true, message: important ? "Marked as important." : "Removed from important.", important });
    } catch (error) {
        return handleError(res, error);
    }
};
