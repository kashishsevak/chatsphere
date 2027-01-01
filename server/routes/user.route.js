import { Router } from "express";
import { getBlocked, searchUsers, toggleList, updateProfile } from "../controllers/user.controller.js";
import upload from "../middlewares/upload.middleware.js";
import { profileValidation } from "../middlewares/validation.js";

const userRouter = Router();

// search users route
// api/user?search=
userRouter.get("/", searchUsers);

// update profile route
// api/user/profile
userRouter.put("/profile", upload.single("avatar"), profileValidation, updateProfile);

// blocked users route
// api/user/blocked
userRouter.get("/blocked", getBlocked);

// block or unblock user route
// api/user/:id/block
userRouter.put("/:id/block", toggleList("blocked"));

// mute or unmute user route
// api/user/:id/mute
userRouter.put("/:id/mute", toggleList("muted"));

export default userRouter;
