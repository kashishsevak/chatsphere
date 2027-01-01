import { isValidObjectId } from "mongoose";
import User from "../models/user.model.js";
import { blockedIds, contactIds, hidePresence, publicFields } from "../services/chat.service.js";
import { removeFromCloudinary, uploadToCloudinary } from "../services/upload.service.js";
import { handleError, httpError } from "../utils/errors.js";

// search users controller
// api/user?search=
export const searchUsers = async (req, res) => {
    try {
        const search = String(req.query.search || "").trim().slice(0, 100);

        if (!search) {
            return res.status(200).json({ success: true, message: "Type to search.", users: [] });
        }

        const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

        const [users, hidden] = await Promise.all([
            User.find({ _id: { $ne: req.user.id }, $or: [{ name: pattern }, { email: pattern }] })
                .select(publicFields)
                .sort({ name: 1 })
                .limit(20)
                .lean(),
            blockedIds(req.user.id),
        ]);

        return res.status(200).json({ success: true, message: "Users found.", users: users.map((user) => hidePresence(user, hidden)) });
    } catch (error) {
        return handleError(res, error);
    }
};

// update profile controller
// api/user/profile
export const updateProfile = async (req, res) => {
    try {
        const { name, bio = "", removeAvatar } = req.body;

        const old = await User.findById(req.user.id).select("+avatarId");

        const update = { name: name.trim(), bio: bio.trim() };

        if (req.file) {
            const upload = await uploadToCloudinary(req.file, { imagesOnly: true });
            update.avatar = upload.url;
            update.avatarId = upload.id;
        } else if (removeAvatar === "true") {
            update.avatar = "";
            update.avatarId = "";
        }

        const user = await User.findByIdAndUpdate(req.user.id, update, { returnDocument: "after", runValidators: true });

        if (update.avatar !== undefined) {
            await removeFromCloudinary(old.avatarId);
        }

        // tell contacts to reload the new name or picture
        const contacts = await contactIds(req.user.id);
        req.app.get("io").to([...contacts, req.user.id]).emit("chat_updated");

        return res.status(200).json({ success: true, message: "Profile updated.", user });
    } catch (error) {
        return handleError(res, error);
    }
};

// blocked users controller
// api/user/blocked
export const getBlocked = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).populate("blocked", "name email avatar");

        return res.status(200).json({ success: true, message: "Blocked users.", users: user.blocked });
    } catch (error) {
        return handleError(res, error);
    }
};

// block or mute toggle controller
// api/user/:id/block , api/user/:id/mute
export const toggleList = (field) => async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidObjectId(id) || id === req.user.id || !(await User.exists({ _id: id }))) {
            throw httpError(400, "Invalid user.");
        }

        const added = !(await User.exists({ _id: req.user.id, [field]: id }));

        const user = await User.findByIdAndUpdate(
            req.user.id,
            added ? { $addToSet: { [field]: id } } : { $pull: { [field]: id } },
            { returnDocument: "after" }
        );

        const word = field === "blocked" ? "blocked" : "muted";

        if (field === "blocked") {
            req.app.get("io").to([req.user.id, id]).emit("chat_updated");
        }

        return res.status(200).json({ success: true, message: added ? `User ${word}.` : `User un${word}.`, user });
    } catch (error) {
        return handleError(res, error);
    }
};
