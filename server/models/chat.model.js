import mongoose from "mongoose";

const chatSchema = new mongoose.Schema({
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    isGroup: {
        type: Boolean,
        default: false,
    },
    groupName: {
        type: String,
        trim: true,
        maxlength: 50,
    },
    groupAvatar: {
        type: String,
        default: "",
    },
    groupAvatarId: {
        type: String,
        select: false,
    },
    admins: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
    },
    // "userA:userB" for one-to-one chats, so a pair can never get two chats
    directKey: {
        type: String,
        unique: true,
        sparse: true,
    },
    // users who removed this chat from their list
    hiddenFor: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], select: false },
    latestMessage: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Message",
    }
},
    {
        timestamps: true
    }
);

chatSchema.index({ members: 1, updatedAt: -1 });

const Chat = mongoose.model("Chat", chatSchema);

export default Chat;
