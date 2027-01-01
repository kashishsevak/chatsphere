import { Router } from "express";
import authRouter from "./auth.route.js";
import userRouter from "./user.route.js";
import chatRouter from "./chat.route.js";
import messageRouter from "./message.route.js";
import { verifytoken } from "../middlewares/auth.middleware.js";

const router = Router();

router.use("/auth", authRouter);
router.use("/user", verifytoken, userRouter);
router.use("/chat", verifytoken, chatRouter);
router.use("/message", verifytoken, messageRouter);

export default router;
