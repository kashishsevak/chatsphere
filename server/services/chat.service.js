import { isValidObjectId, Types } from "mongoose";
import User from "../models/user.model.js";
import Chat from "../models/chat.model.js";
import Message from "../models/message.model.js";
import { httpError } from "../utils/errors.js";

export const publicFields = "name email avatar bio isOnline lastSeen";

export const memberChat = async (chatId, userId) => {
    const chat = isValidObjectId(chatId) && await Chat.findOne({ _id: chatId, members: userId });

    if (!chat) {
        throw httpError(403, "Chat not available.");
    }

    return chat;
};

// ids of everyone this user blocked, or who blocked this user
export const blockedIds = async (userId) => {
    const [me, blockers] = await Promise.all([
        User.findById(userId).select("blocked"),
        User.find({ blocked: userId }).select("_id"),
    ]);

    return new Set([...(me?.blocked || []), ...blockers.map((user) => user._id)].map(String));
};

// hides online status between blocked users
export const hidePresence = (user, hidden) =>
    hidden.has(String(user._id)) ? { ...user, isOnline: false, lastSeen: null } : user;

// ids of people who share a chat with this user and may see their status
export const contactIds = async (userId) => {
    const [ids, hidden] = await Promise.all([
        Chat.distinct("members", { members: userId }),
        blockedIds(userId),
    ]);

    return ids.map(String).filter((id) => id !== userId && !hidden.has(id));
};

// chat list for one user, with unread counters
export const chatsFor = async (userId, filter = {}) => {
    const chats = await Chat.find({
        members: userId,
        hiddenFor: { $ne: userId },
        // an untouched one-to-one chat is only listed for the person who opened it
        $or: [{ isGroup: true }, { latestMessage: { $ne: null } }, { createdBy: userId }],
        ...filter
    })
        .sort({ updatedAt: -1 })
        .populate("members", publicFields)
        .lean();

    const me = new Types.ObjectId(userId);

    const chatIds = chats.map((chat) => chat._id);

    const [counts, hidden, mine, latest] = await Promise.all([
        Message.aggregate([
            { $match: { chatId: { $in: chatIds }, recipients: me, readBy: { $ne: me }, deletedFor: { $ne: me }, isDeleted: false } },
            { $group: { _id: "$chatId", total: { $sum: 1 } } },
        ]),
        blockedIds(userId),
        User.findById(userId).select("blocked"),
        // newest message this user has not cleared, per chat
        Message.aggregate([
            { $match: { chatId: { $in: chatIds }, deletedFor: { $ne: me } } },
            { $sort: { chatId: 1, createdAt: -1 } },
            { $group: { _id: "$chatId", message: { $first: "$_id" } } },
        ]),
    ]);

    const visible = await Message.find({ _id: { $in: latest.map((item) => item.message) } })
        .populate("sender", "name").lean();
    const last = new Map(visible.map((message) => [String(message.chatId), message]));
    const myBlocks = new Set((mine?.blocked || []).map(String));

    const unread = new Map(counts.map((item) => [String(item._id), item.total]));

    return chats.map((chat) => ({
        ...chat,
        latestMessage: last.get(String(chat._id)) || null,
        blockedByMe: !chat.isGroup && chat.members.some((member) => myBlocks.has(String(member._id))),
        members: chat.members.map((member) => hidePresence(member, hidden)),
        unread: unread.get(String(chat._id)) || 0,
        blocked: !chat.isGroup && chat.members.some((member) => hidden.has(String(member._id))),
    }));
};
