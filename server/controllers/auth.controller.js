import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import User from "../models/user.model.js";
import { clearTokenCookie, readToken, sendTokenCookie } from "../utils/token.js";
import { handleError, httpError } from "../utils/errors.js";
import { sendResetMail } from "../utils/mailer.js";

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

const hashPassword = async (password) => {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password.trim(), salt);
};

// register user controller
// api/auth/register
export const register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        const userExist = await User.findOne({ email: email.toLowerCase() });

        if (userExist) {
            throw httpError(409, "User already exist.");
        }

        await User.create({ name, email, password: await hashPassword(password) });

        return res.status(201).json({ success: true, message: "Register successfully." });
    } catch (error) {
        if (error.code === 11000) {
            return handleError(res, httpError(409, "User already exist."));
        }
        return handleError(res, error);
    }
};

// login user controller
// api/auth/login
export const login = async (req, res) => {
    try {
        const { email, password, remember } = req.body;

        const user = await User.findOne({ email: email.toLowerCase() }).select("+password +tokenVersion");

        if (!user || !(await bcrypt.compare(password, user.password))) {
            throw httpError(401, "Invalid email or password.");
        }

        sendTokenCookie(res, user, remember === true);

        return res.status(200).json({ success: true, message: "Login successfully.", user: await User.findById(user.id) });
    } catch (error) {
        return handleError(res, error);
    }
};

// logout user controller
// api/auth/logout
export const logout = async (req, res) => {
    try {
        // close open sockets of this user; other devices reconnect with their own cookie
        if (req.cookies.token) {
            const userId = await readToken(req.cookies.token).catch(() => null);
            if (userId) req.app.get("io").in(userId).disconnectSockets(true);
        }

        clearTokenCookie(res);
        return res.status(200).json({ success: true, message: "Logout successfully." });
    } catch (error) {
        return handleError(res, error);
    }
};

// logged in user controller
// api/auth/me
export const me = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);

        return res.status(200).json({ success: true, message: "User found.", user });
    } catch (error) {
        return handleError(res, error);
    }
};

// forgot password controller
// api/auth/forgot-password
export const forgotPassword = async (req, res) => {
    try {
        const user = await User.findOne({ email: req.body.email.toLowerCase() });

        if (user) {
            const token = randomBytes(32).toString("hex");

            await User.updateOne({ _id: user._id }, { resetToken: hashToken(token), resetExpires: Date.now() + 30 * 60 * 1000 });

            const link = `${process.env.CLIENT_URL || "http://localhost:5173"}/reset-password/${token}`;

            // not awaited: the reply time must not reveal whether the account exists
            sendResetMail(user.email, link).catch((error) => {
                console.error("Password reset email failed:", error);
            });
        }

        return res.status(200).json({ success: true, message: "If that account exists, a reset link has been sent." });
    } catch (error) {
        return handleError(res, error);
    }
};

// reset password controller
// api/auth/reset-password/:token
export const resetPassword = async (req, res) => {
    try {
        const password = await hashPassword(req.body.password);

        const user = await User.findOneAndUpdate(
            { resetToken: hashToken(req.params.token), resetExpires: { $gt: new Date() } },
            { password, $unset: { resetToken: 1, resetExpires: 1 }, $inc: { tokenVersion: 1 } }
        );

        if (!user) {
            throw httpError(400, "This reset link is invalid or has expired.");
        }

        req.app.get("io").in(user.id).disconnectSockets(true);

        return res.status(200).json({ success: true, message: "Password changed. Please login." });
    } catch (error) {
        return handleError(res, error);
    }
};
