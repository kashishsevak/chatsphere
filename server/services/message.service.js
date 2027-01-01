import Chat from "../models/chat.model.js";
import Message from "../models/message.model.js";
import { httpError } from "../utils/errors.js";
import { blockedIds, memberChat } from "./chat.service.js";
import { removeFromCloudinary, uploadToCloudinary } from "./upload.service.js";

export const memberRooms = (chat) => chat.members.map(String);

const publish = async (io, chat, message) => {
    await Chat.updateOne({ _id: chat._id }, { latestMessage: message._id, $set: { hiddenFor: [] } });
    await message.populate("sender", "name avatar");

    const data = message.toObject();
    delete data.fileId;

    io.to(memberRooms(chat)).emit("receive_message", data);

    return data;
};

export const assertCanMessage = async (chat, userId) => {
    if (chat.isGroup) return;

    const hidden = await blockedIds(userId);

    if (chat.members.some((id) => hidden.has(String(id)))) {
        throw httpError(403, "You can't send messages in this chat.");
    }
};

export const createMessage = async (io, userId, { chatId, content = "" } = {}, file) => {
    const chat = await memberChat(chatId, userId);

    if (typeof content !== "string" || (!content.trim() && !file)) {
        throw httpError(400, "Message is empty.");
    }

    if (content.trim().length > 4000) {
        throw httpError(400, "Message is too long (4000 characters max).");
    }

    await assertCanMessage(chat, userId);

    const upload = file && await uploadToCloudinary(file);

    let message;

    try {
        message = await Message.create({
            chatId,
            sender: userId,
            content,
            type: upload ? upload.type : "text",
            fileUrl: upload?.url,
            fileId: upload?.id,
            fileName: file?.originalname,
            recipients: chat.members.filter((id) => String(id) !== userId),
        });
    } catch (error) {
        await removeFromCloudinary(upload?.id);
        throw error;
    }

    return publish(io, chat, message);
};

// grey centred notes such as "Asha created this group"
export const createSystemMessage = async (io, chat, userId, content) => {
    const message = await Message.create({ chatId: chat._id, sender: userId, content, type: "system" });

    return publish(io, chat, message);
};

// field is "deliveredTo" or "readBy"
const markReceipts = async (io, userId, field, event, filter) => {
    const messages = await Message.find({ ...filter, recipients: userId, [field]: { $ne: userId } })
        .select("chatId")
        .lean();

    if (!messages.length) return;

    const update = field === "readBy" ? { readBy: userId, deliveredTo: userId } : { deliveredTo: userId };

    await Message.updateMany({ _id: { $in: messages.map((item) => item._id) } }, { $addToSet: update }, { timestamps: false });

    const byChat = Map.groupBy(messages, (item) => String(item.chatId));
    const chats = await Chat.find({ _id: { $in: [...byChat.keys()] } }).select("members");

    for (const chat of chats) {
        io.to(memberRooms(chat)).emit(event, {
            chatId: chat.id,
            userId,
            messageIds: byChat.get(chat.id).map((item) => String(item._id)),
        });
    }
};

export const markDelivered = async (io, userId, chatId) => {
    if (chatId) await memberChat(chatId, userId);

    await markReceipts(io, userId, "deliveredTo", "message_delivered", chatId ? { chatId } : {});
};

export const markSeen = async (io, userId, chatId) => {
    await memberChat(chatId, userId);

    await markReceipts(io, userId, "readBy", "message_seen", { chatId });
};
