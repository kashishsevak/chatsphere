import { isValidObjectId } from "mongoose";
import User from "../models/user.model.js";
import Chat from "../models/chat.model.js";
import Message from "../models/message.model.js";
import { blockedIds, chatsFor, memberChat } from "../services/chat.service.js";
import { createSystemMessage, memberRooms } from "../services/message.service.js";
import { removeFromCloudinary, uploadToCloudinary } from "../services/upload.service.js";
import { handleError, httpError } from "../utils/errors.js";

// members is already filtered, so $or can list any of my chats, even an empty one
const oneChat = async (userId, chatId) => (await chatsFor(userId, { _id: chatId, $or: [{ members: userId }] }))[0];

const adminGroup = async (chatId, userId) => {
    const chat = await memberChat(chatId, userId);

    if (!chat.isGroup) {
        throw httpError(400, "This is not a group.");
    }

    if (!chat.admins.some((id) => String(id) === userId)) {
        throw httpError(403, "Only a group admin can do this.");
    }

    return chat;
};

// existing users that have no block with the person adding them
const addableUsers = async (ids, userId) => {
    const unique = [...new Set(ids)].filter((id) => id !== userId);
    const hidden = await blockedIds(userId);

    if (unique.some((id) => hidden.has(id))) {
        throw httpError(403, "You can't add a user with whom there is a block.");
    }

    const users = await User.find({ _id: { $in: unique } }).select("name");

    if (users.length !== unique.length) {
        throw httpError(400, "Some users were not found.");
    }

    return users;
};

const nameOf = async (id) => (await User.findById(id).select("name"))?.name || "Someone";

// get my chats controller
// api/chat
export const getChats = async (req, res) => {
    try {
        const chats = await chatsFor(req.user.id);

        return res.status(200).json({ success: true, message: "Chats found.", chats });
    } catch (error) {
        return handleError(res, error);
    }
};

// open one-to-one chat controller
// api/chat
export const openChat = async (req, res) => {
    try {
        const { userId } = req.body;

        if (!isValidObjectId(userId) || userId === req.user.id || !(await User.exists({ _id: userId }))) {
            throw httpError(400, "Choose another user.");
        }

        const directKey = [req.user.id, userId].sort().join(":");

        const chat = await Chat.findOneAndUpdate(
            { directKey },
            { $setOnInsert: { members: [req.user.id, userId], createdBy: req.user.id, directKey } },
            { upsert: true, returnDocument: "after" }
        );

        await Chat.updateOne({ _id: chat._id }, { $pull: { hiddenFor: req.user.id } }, { timestamps: false });

        // if the other person opened it first and nothing was sent yet, list it for me too
        if (!chat.latestMessage) {
            await Chat.updateOne({ _id: chat._id }, { createdBy: req.user.id });
        }

        return res.status(200).json({ success: true, message: "Chat ready.", chat: await oneChat(req.user.id, chat._id) });
    } catch (error) {
        return handleError(res, error);
    }
};

// create group controller
// api/chat/group
export const createGroup = async (req, res) => {
    try {
        const { groupName, members } = req.body;

        const users = await addableUsers(members, req.user.id);

        if (users.length < 2) {
            throw httpError(400, "A group needs at least 2 other people.");
        }

        const chat = await Chat.create({
            isGroup: true,
            groupName: groupName.trim(),
            createdBy: req.user.id,
            admins: [req.user.id],
            members: [req.user.id, ...users.map((user) => user._id)],
        });

        const io = req.app.get("io");

        await createSystemMessage(io, chat, req.user.id, `${await nameOf(req.user.id)} created this group`);

        return res.status(201).json({ success: true, message: "Group created.", chat: await oneChat(req.user.id, chat._id) });
    } catch (error) {
        return handleError(res, error);
    }
};

// rename group or change its picture controller
// api/chat/:id/group
export const updateGroup = async (req, res) => {
    try {
        const chat = await adminGroup(req.params.id, req.user.id);
        const name = String(req.body?.groupName || "").trim();

        if (!name && !req.file) {
            throw httpError(400, "Nothing to update.");
        }

        if (name.length > 50) {
            throw httpError(400, "Group name can have 50 characters at most.");
        }

        const changes = [];

        if (name && name !== chat.groupName) {
            chat.groupName = name;
            changes.push(`renamed the group to "${name}"`);
        }

        let oldAvatar;

        if (req.file) {
            const upload = await uploadToCloudinary(req.file, { imagesOnly: true });
            oldAvatar = (await Chat.findById(chat._id).select("+groupAvatarId")).groupAvatarId;
            chat.groupAvatar = upload.url;
            chat.groupAvatarId = upload.id;
            changes.push("changed the group picture");
        }

        await chat.save();
        await removeFromCloudinary(oldAvatar);

        const io = req.app.get("io");

        if (changes.length) {
            await createSystemMessage(io, chat, req.user.id, `${await nameOf(req.user.id)} ${changes.join(" and ")}`);
        }

        io.to(memberRooms(chat)).emit("chat_updated");

        return res.status(200).json({ success: true, message: "Group updated." });
    } catch (error) {
        return handleError(res, error);
    }
};

// add group members controller
// api/chat/:id/members
export const addMembers = async (req, res) => {
    try {
        const chat = await adminGroup(req.params.id, req.user.id);
        const before = new Set(memberRooms(chat));
        const users = await addableUsers(req.body.userIds.filter((id) => !before.has(id)), req.user.id);

        if (!users.length) {
            throw httpError(400, "They are already in the group.");
        }

        chat.members.push(...users.map((user) => user._id));
        await chat.save();

        const io = req.app.get("io");
        const names = users.map((user) => user.name).join(", ");

        await createSystemMessage(io, chat, req.user.id, `${await nameOf(req.user.id)} added ${names}`);
        io.to(memberRooms(chat)).emit("chat_updated");

        return res.status(200).json({ success: true, message: "Members added." });
    } catch (error) {
        return handleError(res, error);
    }
};

// remove a member, or leave the group controller
// api/chat/:id/members/:userId
export const removeMember = async (req, res) => {
    try {
        const { id, userId } = req.params;
        const leaving = userId === req.user.id;
        const chat = leaving ? await memberChat(id, req.user.id) : await adminGroup(id, req.user.id);

        if (!chat.isGroup) {
            throw httpError(400, "This is not a group.");
        }

        if (!memberRooms(chat).includes(userId)) {
            throw httpError(404, "That user is not in the group.");
        }

        const removedName = await nameOf(userId);
        const actorName = leaving ? removedName : await nameOf(req.user.id);
        const io = req.app.get("io");

        chat.members.pull(userId);
        chat.admins.pull(userId);

        if (!chat.members.length) {
            const files = await Message.find({ chatId: chat._id, fileId: { $ne: null } }).select("+fileId");
            await Promise.all(files.map((message) => removeFromCloudinary(message.fileId)));
            await Message.deleteMany({ chatId: chat._id });
            await chat.deleteOne();
        } else {
            // a group always keeps an admin
            if (!chat.admins.length) {
                chat.admins.push(chat.members[0]);
            }

            await chat.save();
            await Message.updateMany({ chatId: chat._id }, { $pull: { recipients: userId } }, { timestamps: false });
            await createSystemMessage(io, chat, req.user.id, leaving ? `${removedName} left` : `${actorName} removed ${removedName}`);
            io.to(memberRooms(chat)).emit("chat_updated");
        }

        io.to(userId).emit("chat_removed", { chatId: id });

        return res.status(200).json({ success: true, message: leaving ? "You left the group." : "Member removed." });
    } catch (error) {
        return handleError(res, error);
    }
};

// make or dismiss a group admin controller
// api/chat/:id/admins/:userId
export const toggleAdmin = async (req, res) => {
    try {
        const { userId } = req.params;
        const chat = await adminGroup(req.params.id, req.user.id);

        if (!memberRooms(chat).includes(userId)) {
            throw httpError(404, "That user is not in the group.");
        }

        const isAdmin = chat.admins.some((id) => String(id) === userId);

        if (isAdmin && chat.admins.length === 1) {
            throw httpError(400, "A group needs at least one admin.");
        }

        isAdmin ? chat.admins.pull(userId) : chat.admins.push(userId);
        await chat.save();

        req.app.get("io").to(memberRooms(chat)).emit("chat_updated");

        return res.status(200).json({ success: true, message: isAdmin ? "Admin dismissed." : "Admin added." });
    } catch (error) {
        return handleError(res, error);
    }
};

const hideMessages = (chatId, userId) => Message.updateMany(
    { chatId, importantBy: { $ne: userId } },
    { $addToSet: { deletedFor: userId } },
    { timestamps: false }
);

// clear conversation: only for me, important messages stay
// api/chat/:id/clear
export const clearChat = async (req, res) => {
    try {
        const chat = await memberChat(req.params.id, req.user.id);

        await hideMessages(chat._id, req.user.id);
        req.app.get("io").to(req.user.id).emit("chat_cleared", { chatId: chat.id });

        return res.status(200).json({ success: true, message: "Conversation cleared." });
    } catch (error) {
        return handleError(res, error);
    }
};

// delete chat: remove it from my list only
// api/chat/:id
export const deleteChat = async (req, res) => {
    try {
        const chat = await memberChat(req.params.id, req.user.id);

        await hideMessages(chat._id, req.user.id);
        await Chat.updateOne({ _id: chat._id }, { $addToSet: { hiddenFor: req.user.id } }, { timestamps: false });
        req.app.get("io").to(req.user.id).emit("chat_removed", { chatId: chat.id });

        return res.status(200).json({ success: true, message: "Chat deleted." });
    } catch (error) {
        return handleError(res, error);
    }
};
