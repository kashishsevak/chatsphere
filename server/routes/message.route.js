import { Router } from "express";
import { deleteMessage, editMessage, getMessages, reactToMessage, sendMessage, toggleImportant } from "../controllers/message.controller.js";
import upload from "../middlewares/upload.middleware.js";

const messageRouter = Router();

// message history route
// api/message/:chatId
messageRouter.get("/:chatId", getMessages);

// send message route
// api/message
messageRouter.post("/", upload.single("file"), sendMessage);

// edit message route
// api/message/:id
messageRouter.patch("/:id", editMessage);

// delete message route
// api/message/:id
messageRouter.delete("/:id", deleteMessage);

// react to message route
// api/message/:id/reaction
messageRouter.put("/:id/reaction", reactToMessage);

// mark or unmark important
messageRouter.put("/:id/important", toggleImportant);

export default messageRouter;
