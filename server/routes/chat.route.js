import { Router } from "express";
import { addMembers, clearChat, deleteChat, createGroup, getChats, openChat, removeMember, toggleAdmin, updateGroup } from "../controllers/chat.controller.js";
import upload from "../middlewares/upload.middleware.js";
import { groupValidation, membersValidation } from "../middlewares/validation.js";

const chatRouter = Router();

// get my chats route
// api/chat
chatRouter.get("/", getChats);

// open one-to-one chat route
// api/chat
chatRouter.post("/", openChat);

// create group route
// api/chat/group
chatRouter.post("/group", groupValidation, createGroup);

// update group name or picture route
// api/chat/:id/group
chatRouter.patch("/:id/group", upload.single("avatar"), updateGroup);

// add group members route
// api/chat/:id/members
chatRouter.post("/:id/members", membersValidation, addMembers);

// remove member or leave group route
// api/chat/:id/members/:userId
chatRouter.delete("/:id/members/:userId", removeMember);

// make or dismiss admin route
// api/chat/:id/admins/:userId
chatRouter.put("/:id/admins/:userId", toggleAdmin);

// clear my copy of a conversation
chatRouter.post("/:id/clear", clearChat);

// remove a chat from my list
chatRouter.delete("/:id", deleteChat);

export default chatRouter;
