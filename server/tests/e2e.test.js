// End-to-end tests with real HTTP, real Socket.io and a real MongoDB.
// Uses a throwaway database that is dropped afterwards. Cloudinary is replaced by a stand-in.
import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { io as connect } from "socket.io-client";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret";
process.env.CLOUDINARY_URL = "cloudinary://key:secret@test";
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/chatsphere_test";
delete process.env.SMTP_HOST;

const { default: cloudinary } = await import("../configs/cloudinary.js");
const removed = [];
cloudinary.uploader.upload_stream = (options, done) => ({
    end: () => done(null, { secure_url: `https://res.cloudinary.com/test/${options.public_id}`, public_id: options.public_id }),
});
cloudinary.uploader.destroy = async (id) => removed.push(id);

const { default: createApp } = await import("../app.js");

let base;
let server;
let io;
const sockets = [];

const call = async (who, method, path, body) => {
    const form = body instanceof FormData;
    const res = await fetch(base + "/api" + path, {
        method,
        headers: { ...(!form && body && { "Content-Type": "application/json" }), ...(who.cookie && { cookie: who.cookie }) },
        body: form ? body : body && (typeof body === "string" ? body : JSON.stringify(body)),
    });
    const set = res.headers.get("set-cookie");
    if (set) who.cookie = set.split(";")[0];
    return { status: res.status, cookie: set, ...(await res.json()) };
};

const next = (socket, event, match = () => true) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("No event " + event)), 4000);
    const handler = (data) => {
        if (!match(data)) return;
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(data);
    };
    socket.on(event, handler);
});

const quiet = (socket, event, ms = 300) => new Promise((resolve, reject) => {
    const handler = () => reject(new Error("Unexpected " + event));
    socket.once(event, handler);
    setTimeout(() => { socket.off(event, handler); resolve(); }, ms);
});

const openSocket = async (who) => {
    const socket = connect(base, { extraHeaders: { cookie: who.cookie }, forceNew: true, reconnection: false });
    sockets.push(socket);
    await next(socket, "connect");
    return socket;
};

const password = "Secret@123";

const createUser = async (name) => {
    const user = { email: `${name.toLowerCase()}@test.dev` };
    assert.equal((await call(user, "POST", "/auth/register", { name, email: user.email, password })).status, 201);
    const res = await call(user, "POST", "/auth/login", { email: user.email, password });
    assert.equal(res.status, 200);
    user.id = res.user._id;
    return user;
};

const fileForm = (fields, field, name, type, size = 10) => {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    form.append(field, new Blob([new Uint8Array(size)], { type }), name);
    return form;
};

let asha, ben, chloe, dev, chat, group;

test.before(async () => {
    await mongoose.connect(process.env.MONGODB_URI);
    await mongoose.connection.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
    ({ server, io } = createApp());
    await new Promise((resolve) => server.listen(0, resolve));
    base = `http://localhost:${server.address().port}`;
});

test.after(async () => {
    sockets.forEach((socket) => socket.close());
    await new Promise((resolve) => io.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

test("registration validates input and rejects duplicates", async () => {
    assert.equal((await call({}, "POST", "/auth/register", {})).status, 400);
    assert.equal((await call({}, "POST", "/auth/register", { name: "A", email: "bad", password })).status, 400);
    assert.equal((await call({}, "POST", "/auth/register", { name: "A", email: "a@test.dev", password: "weak" })).status, 400);
    assert.equal((await call({}, "POST", "/auth/register", "{not json")).status, 400);
    [asha, ben, chloe, dev] = [await createUser("Asha"), await createUser("Ben"), await createUser("Chloe"), await createUser("Dev")];
    const again = await call({}, "POST", "/auth/register", { name: "X", email: "ASHA@test.dev", password });
    assert.equal(again.status, 409);
});

test("login sets an HTTP-only cookie and never returns secrets", async () => {
    const who = {};
    const session = await call(who, "POST", "/auth/login", { email: asha.email, password });
    assert.match(session.cookie, /HttpOnly/);
    assert.doesNotMatch(session.cookie, /Expires|Max-Age/);
    assert.equal(session.user.password, undefined);
    assert.equal(session.user.tokenVersion, undefined);
    assert.equal(session.token, undefined);
    const kept = await call(who, "POST", "/auth/login", { email: asha.email, password, remember: true });
    assert.match(kept.cookie, /Max-Age=2592000/);
    assert.equal((await call({}, "POST", "/auth/login", { email: asha.email, password: "Wrong@123" })).status, 401);
    assert.equal((await call({}, "POST", "/auth/login", { email: { $ne: "" }, password })).status, 400);
    assert.equal((await call({}, "GET", "/auth/me")).status, 401);
    assert.equal((await call({ cookie: "token=garbage" }, "GET", "/chat")).status, 401);
    assert.equal((await call({}, "GET", "/nothing")).status, 404);
    await call(who, "POST", "/auth/logout");
    assert.equal((await call(who, "GET", "/auth/me")).status, 401);
});

test("sockets need a valid cookie", async () => {
    const socket = connect(base, { forceNew: true, reconnection: false });
    sockets.push(socket);
    assert.equal((await next(socket, "connect_error")).message, "unauthorized");
});

test("user search by name or email", async () => {
    assert.deepEqual((await call(asha, "GET", "/user?search=")).users, []);
    assert.equal((await call(asha, "GET", "/user?search=ben")).users[0]._id, ben.id);
    assert.equal((await call(asha, "GET", "/user?search=chloe@")).users[0]._id, chloe.id);
    assert.equal((await call(asha, "GET", "/user?search=asha")).users.length, 0);
    assert.equal((await call(asha, "GET", "/user?search=.*")).users.length, 0);
    assert.equal((await call(asha, "GET", "/user?search=ben")).users[0].password, undefined);
});

test("one-to-one chat is unique and hidden until used", async () => {
    const [first, second] = await Promise.all([1, 2].map(() => call(asha, "POST", "/chat", { userId: ben.id })));
    assert.equal(first.chat._id, second.chat._id);
    chat = first.chat;
    assert.equal((await call(ben, "GET", "/chat")).chats.length, 0);
    assert.equal((await call(asha, "GET", "/chat")).chats.length, 1);
    assert.equal((await call(asha, "POST", "/chat", { userId: asha.id })).status, 400);
    assert.equal((await call(asha, "POST", "/chat", { userId: "nope" })).status, 400);
});

test("real-time send, delivered, seen, unread and offline delivery", async () => {
    asha.socket = await openSocket(asha);

    // ben is offline, so the message is only "sent"
    const offline = await asha.socket.emitWithAck("send_message", { chatId: chat._id, content: "hello" });
    assert.equal(offline.success, true);
    assert.equal(offline.data.deliveredTo.length, 0);
    assert.equal((await call(ben, "GET", "/chat")).chats[0].unread, 1);

    const delivered = next(asha.socket, "message_delivered");
    const online = next(asha.socket, "user_online", (data) => data.userId === ben.id);
    ben.socket = await openSocket(ben);
    assert.deepEqual((await delivered).messageIds, [offline.data._id]);
    await online;

    const incoming = next(ben.socket, "receive_message");
    await asha.socket.emitWithAck("send_message", { chatId: chat._id, content: "are you there?" });
    assert.equal((await incoming).content, "are you there?");
    assert.equal((await call(ben, "GET", "/chat")).chats[0].unread, 2);

    const seen = next(asha.socket, "message_seen");
    ben.socket.emit("message_seen", { chatId: chat._id });
    assert.equal((await seen).messageIds.length, 2);
    assert.equal((await call(ben, "GET", "/chat")).chats[0].unread, 0);

    const history = await call(ben, "GET", `/message/${chat._id}`);
    assert.deepEqual(history.messages.map((m) => m.content), ["hello", "are you there?"]);
    assert.equal(history.messages[0].readBy[0], ben.id);
});

test("typing indicator reaches only the other member", async () => {
    chloe.socket = await openSocket(chloe);
    const typing = next(ben.socket, "typing");
    const silent = quiet(chloe.socket, "typing");
    asha.socket.emit("typing", { chatId: chat._id });
    assert.equal((await typing).userId, asha.id);
    await silent;
    const stop = next(ben.socket, "stop_typing");
    asha.socket.emit("stop_typing", { chatId: chat._id });
    await stop;
});

test("outsiders and bad input are refused", async () => {
    assert.equal((await call(chloe, "GET", `/message/${chat._id}`)).status, 403);
    assert.equal((await chloe.socket.emitWithAck("send_message", { chatId: chat._id, content: "hi" })).success, false);
    assert.equal((await chloe.socket.emitWithAck("message_seen", { chatId: chat._id })).success, false);
    assert.equal((await asha.socket.emitWithAck("send_message", { chatId: chat._id, content: "   " })).message, "Message is empty.");
    assert.equal((await asha.socket.emitWithAck("send_message", { chatId: chat._id, content: { a: 1 } })).success, false);
    assert.equal((await asha.socket.emitWithAck("send_message", null)).success, false);
    assert.equal((await call(asha, "POST", "/message", { chatId: chat._id, content: "x".repeat(4001) })).status, 400);
    assert.equal((await call(asha, "GET", `/message/${chat._id}?before=junk`)).status, 400);
});

test("edit and delete are limited to the sender", async () => {
    const sent = await call(asha, "POST", "/message", { chatId: chat._id, content: "typo" });
    assert.equal(sent.status, 201);
    assert.equal((await call(ben, "PATCH", `/message/${sent.data._id}`, { content: "hacked" })).status, 403);
    assert.equal((await call(ben, "DELETE", `/message/${sent.data._id}`)).status, 403);
    assert.equal((await call(chloe, "DELETE", `/message/${sent.data._id}`)).status, 403);

    let update = next(ben.socket, "message_updated");
    await call(asha, "PATCH", `/message/${sent.data._id}`, { content: "fixed" });
    const edited = await update;
    assert.equal(edited.content, "fixed");
    assert.equal(edited.isEdited, true);

    update = next(ben.socket, "message_updated");
    await call(asha, "DELETE", `/message/${sent.data._id}`);
    const deleted = await update;
    assert.equal(deleted.isDeleted, true);
    assert.equal(deleted.content, "");
    assert.equal((await call(asha, "PATCH", `/message/${sent.data._id}`, { content: "back" })).status, 404);
});

test("message reactions add, replace, remove and stay private", async () => {
    const sent = await call(asha, "POST", "/message", { chatId: chat._id, content: "react to me" });
    const url = `/message/${sent.data._id}/reaction`;

    const update = next(asha.socket, "message_updated");
    assert.equal((await call(ben, "PUT", url, { emoji: "👍" })).status, 200);
    assert.deepEqual((await update).reactions, [{ user: ben.id, emoji: "👍" }]);
    assert.deepEqual((await call(ben, "PUT", url, { emoji: "❤️" })).data.reactions, [{ user: ben.id, emoji: "❤️" }]);
    await Promise.all([call(asha, "PUT", url, { emoji: "😂" }), call(ben, "PUT", url, { emoji: "😮" })]);
    assert.equal((await mongoose.models.Message.findById(sent.data._id)).reactions.length, 2);
    assert.equal((await call(ben, "PUT", url, { emoji: "😮" })).data.reactions.length, 1);

    assert.equal((await call(ben, "PUT", url, { emoji: "hello" })).status, 400);
    assert.equal((await call(ben, "PUT", url, { emoji: "👍👍" })).status, 400);
    assert.equal((await call(ben, "PUT", url, {})).status, 400);
    assert.equal((await call(chloe, "PUT", url, { emoji: "👍" })).status, 403);

    assert.deepEqual((await call(asha, "DELETE", `/message/${sent.data._id}`)).data.reactions, []);
    assert.equal((await call(ben, "PUT", url, { emoji: "👍" })).status, 404);
});

test("history is paged", async () => {
    for (let i = 0; i < 35; i++) await call(asha, "POST", "/message", { chatId: chat._id, content: "n" + i });
    const page = await call(ben, "GET", `/message/${chat._id}`);
    assert.equal(page.messages.length, 30);
    assert.equal(page.hasMore, true);
    const older = await call(ben, "GET", `/message/${chat._id}?before=${page.messages[0].createdAt}`);
    assert.equal(older.hasMore, false);
    assert.equal(older.messages.at(-1).content, "n4");
});

test("image and file sharing", async () => {
    const image = await call(asha, "POST", "/message", fileForm({ chatId: chat._id }, "file", "photo.png", "image/png"));
    assert.equal(image.data.type, "image");
    assert.equal(image.data.fileId, undefined);
    const doc = await call(asha, "POST", "/message", fileForm({ chatId: chat._id, content: "report" }, "file", "résumé.pdf", "application/pdf"));
    assert.equal(doc.data.type, "file");
    assert.equal(doc.data.fileName, "résumé.pdf");
    assert.match(doc.data.fileUrl, /\.pdf$/);
    const big = await call(asha, "POST", "/message", fileForm({ chatId: chat._id }, "file", "big.bin", "application/octet-stream", 5 * 1024 * 1024 + 1));
    assert.equal(big.status, 413);
    assert.equal((await call(chloe, "POST", "/message", fileForm({ chatId: chat._id }, "file", "a.png", "image/png"))).status, 403);
    const before = removed.length;
    await call(asha, "DELETE", `/message/${image.data._id}`);
    assert.equal(removed.length, before + 1);
});

test("profile name, bio and avatar", async () => {
    assert.equal((await call(asha, "PUT", "/user/profile", { name: "" })).status, 400);
    const res = await call(asha, "PUT", "/user/profile", fileForm({ name: "Asha Rao", bio: "Hello" }, "avatar", "me.png", "image/png"));
    assert.equal(res.user.name, "Asha Rao");
    assert.equal(res.user.bio, "Hello");
    assert.match(res.user.avatar, /^https:\/\/res\.cloudinary\.com/);
    assert.equal(res.user.avatarId, undefined);
    assert.equal((await call(asha, "PUT", "/user/profile", fileForm({ name: "Asha" }, "avatar", "x.pdf", "application/pdf"))).status, 400);
    const cleared = await call(asha, "PUT", "/user/profile", fileForm({ name: "Asha", removeAvatar: "true" }, "unused", "a", "text/plain"));
    assert.equal(cleared.status, 400);
    const form = new FormData();
    form.append("name", "Asha");
    form.append("removeAvatar", "true");
    assert.equal((await call(asha, "PUT", "/user/profile", form)).user.avatar, "");
});

test("block stops messages, typing and presence; mute is saved", async () => {
    const res = await call(ben, "PUT", `/user/${asha.id}/block`);
    assert.equal(res.message, "User blocked.");
    assert.equal((await call(ben, "GET", "/user/blocked")).users[0]._id, asha.id);
    assert.equal((await asha.socket.emitWithAck("send_message", { chatId: chat._id, content: "hi" })).success, false);
    assert.equal((await ben.socket.emitWithAck("send_message", { chatId: chat._id, content: "hi" })).success, false);
    const silent = quiet(ben.socket, "typing");
    asha.socket.emit("typing", { chatId: chat._id });
    await silent;
    const seenByAsha = (await call(asha, "GET", "/chat")).chats.find((c) => c._id === chat._id);
    assert.equal(seenByAsha.blocked, true);
    assert.equal(seenByAsha.members.find((m) => m._id === ben.id).isOnline, false);
    assert.equal((await call(asha, "POST", "/chat/group", { groupName: "No", members: [ben.id, chloe.id] })).status, 403);
    assert.equal((await call(ben, "PUT", `/user/${asha.id}/block`)).message, "User unblocked.");
    assert.equal((await asha.socket.emitWithAck("send_message", { chatId: chat._id, content: "hi again" })).success, true);
    assert.deepEqual((await call(ben, "PUT", `/user/${asha.id}/mute`)).user.muted, [asha.id]);
    assert.deepEqual((await call(ben, "PUT", `/user/${asha.id}/mute`)).user.muted, []);
    assert.equal((await call(ben, "PUT", `/user/${ben.id}/block`)).status, 400);
});

test("group creation, permissions and membership", async () => {
    assert.equal((await call(asha, "POST", "/chat/group", { groupName: "Two", members: [ben.id] })).status, 400);
    assert.equal((await call(asha, "POST", "/chat/group", { groupName: "", members: [ben.id, chloe.id] })).status, 400);
    const notice = next(chloe.socket, "receive_message");
    const made = await call(asha, "POST", "/chat/group", { groupName: "College", members: [ben.id, chloe.id] });
    assert.equal(made.status, 201);
    group = made.chat;
    assert.match((await notice).content, /created this group/);
    assert.equal(group.unread, 0);

    const url = `/chat/${group._id}`;
    assert.equal((await call(ben, "PATCH", url + "/group", { groupName: "Mine" })).status, 403);
    assert.equal((await call(ben, "POST", url + "/members", { userIds: [dev.id] })).status, 403);
    assert.equal((await call(ben, "DELETE", `${url}/members/${chloe.id}`)).status, 403);
    assert.equal((await call(ben, "PUT", `${url}/admins/${ben.id}`)).status, 403);
    assert.equal((await call(asha, "PUT", `${url}/admins/${asha.id}`)).status, 400);
    assert.equal((await call(asha, "PATCH", url + "/group", { groupName: "College Friends" })).status, 200);
    assert.equal((await call(asha, "PATCH", url + "/group", fileForm({}, "avatar", "g.png", "image/png"))).status, 200);
    assert.equal((await call(asha, "POST", url + "/members", { userIds: [dev.id] })).status, 200);
    assert.equal((await call(asha, "PUT", `${url}/admins/${ben.id}`)).message, "Admin added.");
});

test("group receipts count every recipient", async () => {
    const sent = await asha.socket.emitWithAck("send_message", { chatId: group._id, content: "fest plan" });
    assert.equal(sent.data.recipients.length, 3);
    for (const user of [ben, chloe]) {
        const seen = next(asha.socket, "message_seen", (d) => d.userId === user.id);
        user.socket.emit("message_seen", { chatId: group._id });
        await seen;
    }
    const last = (await call(asha, "GET", `/message/${group._id}`)).messages.at(-1);
    assert.equal(last.readBy.length, 2);
});

test("admins moderate, members leave, access ends", async () => {
    const url = `/chat/${group._id}`;
    const sent = await call(chloe, "POST", "/message", { chatId: group._id, content: "spam" });
    assert.equal((await call(ben, "DELETE", `/message/${sent.data._id}`)).status, 200);

    const gone = next(chloe.socket, "chat_removed");
    assert.equal((await call(ben, "DELETE", `${url}/members/${chloe.id}`)).status, 200);
    assert.equal((await gone).chatId, group._id);
    assert.equal((await call(chloe, "GET", `/message/${group._id}`)).status, 403);
    const silent = quiet(chloe.socket, "receive_message");
    await call(asha, "POST", "/message", { chatId: group._id, content: "after removal" });
    await silent;

    // when every admin leaves, someone else takes over
    assert.equal((await call(asha, "DELETE", `${url}/members/${asha.id}`)).status, 200);
    assert.equal((await call(ben, "DELETE", `${url}/members/${ben.id}`)).status, 200);
    const left = (await call(dev, "GET", "/chat")).chats.find((c) => c._id === group._id);
    assert.deepEqual(left.admins, [dev.id]);
    assert.equal((await call(dev, "DELETE", `${url}/members/${dev.id}`)).status, 200);
    assert.equal(await mongoose.models.Message.countDocuments({ chatId: group._id }), 0);
});

test("offline status and last seen", async () => {
    const offline = next(asha.socket, "user_offline", (d) => d.userId === ben.id);
    ben.socket.close();
    assert.ok((await offline).lastSeen);
    const member = (await call(asha, "GET", "/chat")).chats.find((c) => c._id === chat._id).members.find((m) => m._id === ben.id);
    assert.equal(member.isOnline, false);
    assert.ok(member.lastSeen);
});

test("forgot and reset password ends old sessions", async () => {
    const lines = [];
    const log = console.log;
    console.log = (line) => lines.push(String(line));
    const known = await call({}, "POST", "/auth/forgot-password", { email: dev.email });
    const unknown = await call({}, "POST", "/auth/forgot-password", { email: "nobody@test.dev" });
    await new Promise((resolve) => setTimeout(resolve, 100));
    console.log = log;
    assert.equal(known.message, unknown.message);
    const token = lines.join("\n").match(/reset-password\/([a-f0-9]{64})/)[1];
    assert.equal((await call({}, "POST", `/auth/reset-password/${token}`, { password: "weak" })).status, 400);
    assert.equal((await call({}, "POST", `/auth/reset-password/${token}`, { password: "Newpass@123" })).status, 200);
    assert.equal((await call({}, "POST", `/auth/reset-password/${token}`, { password: "Newpass@123" })).status, 400);
    assert.equal((await call(dev, "GET", "/auth/me")).status, 401);
    assert.equal((await call({}, "POST", "/auth/login", { email: dev.email, password: "Newpass@123" })).status, 200);
});
