import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { httpError } from "./errors.js";

const cookieOptions = () => ({
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false",
});

export const sendTokenCookie = (res, user, remember) => {
    const days = remember ? 30 : 1;

    const token = jwt.sign(
        { id: user.id, version: user.tokenVersion || 0 },
        process.env.JWT_SECRET,
        { expiresIn: `${days}d` }
    );

    // without maxAge the cookie ends when the browser closes
    res.cookie("token", token, {
        ...cookieOptions(),
        ...(remember && { maxAge: days * 24 * 60 * 60 * 1000 })
    });
};

export const clearTokenCookie = (res) => res.clearCookie("token", cookieOptions());

// returns the logged in user's id, or throws 401
export const readToken = async (token) => {
    let decode;

    try {
        decode = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        throw httpError(401, "Please login again.");
    }

    const user = await User.findById(decode.id).select("+tokenVersion");

    if (!user || user.tokenVersion !== decode.version) {
        throw httpError(401, "Please login again.");
    }

    return user.id;
};
