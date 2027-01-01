import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 50,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
    },
    password: {
        type: String,
        required: true,
        select: false,
    },
    avatar: {
        type: String,
        default: "",
    },
    avatarId: {
        type: String,
        select: false,
    },
    bio: {
        type: String,
        default: "",
        maxlength: 160,
    },
    isOnline: {
        type: Boolean,
        default: false,
    },
    lastSeen: Date,
    blocked: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    muted: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    // raising this number logs out every older session
    tokenVersion: {
        type: Number,
        default: 0,
        select: false,
    },
    resetToken: {
        type: String,
        select: false,
    },
    resetExpires: {
        type: Date,
        select: false,
    }
},
    {
        timestamps: true
    }
);

const User = mongoose.model("User", userSchema);

export default User;
