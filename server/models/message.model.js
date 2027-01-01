import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
    chatId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Chat",
        required: true,
    },
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    content: {
        type: String,
        default: "",
        trim: true,
        maxlength: 4000,
    },
    type: {
        type: String,
        enum: ["text", "image", "file", "system"],
        default: "text",
    },
    fileUrl: String,
    fileName: String,
    fileId: {
        type: String,
        select: false,
    },
    isEdited: {
        type: Boolean,
        default: false,
    },
    isDeleted: {
        type: Boolean,
        default: false,
    },
    // one reaction per person, like WhatsApp
    reactions: [{
        _id: false,
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        emoji: String,
    }],
    // members who should receive it, fixed at the time of sending
    recipients: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    deliveredTo: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    // private, per-user lists (never sent to other people)
    importantBy: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], select: false },
    deletedFor: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], select: false },
},
    {
        timestamps: true
    }
);

messageSchema.index({ chatId: 1, createdAt: -1 });
messageSchema.index({ recipients: 1, chatId: 1 });

const Message = mongoose.model("Message", messageSchema);

export default Message;
