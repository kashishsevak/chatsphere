import User from "../models/user.model.js";
import { blockedIds, contactIds, memberChat } from "../services/chat.service.js";
import { createMessage, markDelivered, markSeen } from "../services/message.service.js";
import { readToken } from "../utils/token.js";

const isConnected = (io, userId) => io.sockets.adapter.rooms.has(userId);

const announcePresence = async (io, userId) => {
    const isOnline = isConnected(io, userId);
    const lastSeen = new Date();

    await User.updateOne({ _id: userId }, { isOnline, lastSeen }, { timestamps: false });

    const contacts = await contactIds(userId);

    if (contacts.length) {
        io.to(contacts).emit(isOnline ? "user_online" : "user_offline", { userId, lastSeen });
    }
};

const relayTyping = async (socket, event, chatId) => {
    const userId = socket.data.userId;
    const chat = await memberChat(chatId, userId);
    const hidden = await blockedIds(userId);
    const others = chat.members.map(String).filter((id) => id !== userId && !hidden.has(id));

    if (others.length) {
        socket.to(others).emit(event, { chatId, userId });
    }
};

const registerSockets = (io) => {
    // only logged in users may connect
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.headers.cookie?.match(/(?:^|;\s*)token=([^;]+)/)?.[1];
            socket.data.userId = await readToken(token);
            next();
        } catch {
            next(new Error("unauthorized"));
        }
    });

    io.on("connection", (socket) => {
        const userId = socket.data.userId;

        // every tab of a user shares one room named after the user id
        socket.join(userId);

        // runs a handler and reports success or failure to the sender
        const on = (event, handler) => {
            socket.on(event, async (data, ack) => {
                try {
                    const result = await handler(data || {});
                    if (typeof ack === "function") ack({ success: true, data: result });
                } catch (error) {
                    if (!error.status) console.error("Socket event failed:", error);
                    if (typeof ack === "function") ack({ success: false, message: error.status ? error.message : "Something went wrong." });
                }
            });
        };

        on("send_message", ({ chatId, content }) => createMessage(io, userId, { chatId, content }));
        on("typing", ({ chatId }) => relayTyping(socket, "typing", chatId));
        on("stop_typing", ({ chatId }) => relayTyping(socket, "stop_typing", chatId));
        on("message_delivered", ({ chatId }) => markDelivered(io, userId, chatId));
        on("message_seen", ({ chatId }) => markSeen(io, userId, chatId));

        socket.on("disconnect", () => {
            if (!isConnected(io, userId)) {
                announcePresence(io, userId).catch((error) => {
                    console.error("Presence update failed:", error);
                });
            }
        });

        Promise.all([announcePresence(io, userId), markDelivered(io, userId)])
            .catch((error) => {
                console.error("Socket initialization failed:", error);
            });
    });
};

export default registerSockets;
