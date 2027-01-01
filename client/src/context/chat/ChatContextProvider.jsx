import React, { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useMatch, useNavigate } from 'react-router-dom'
import { io } from 'socket.io-client'
import { toast } from 'react-toastify'
import ChatContext from './ChatContext'
import UserContext from '../user/UserContext'
import apiInstance, { API_URL, errorMessage } from '../../api/apiInstance'
import { chatDetails, preview } from '../../utils/chat'

const socketUrl = API_URL.startsWith('http') ? new URL(API_URL).origin : undefined;

const ChatContextProvider = ({ children }) => {
    const { user, refreshUser, notify } = useContext(UserContext);
    // useNavigate changes with every page, so keep it in a ref: the socket must stay connected
    const navigate = useNavigate();
    const navigateRef = useRef(navigate);

    const [socket, setSocket] = useState(null);
    const [connected, setConnected] = useState(true);
    const [chats, setChats] = useState([]);
    const [loaded, setLoaded] = useState(false);
    const [typing, setTyping] = useState({});
    // changes on every (re)connect so the open conversation reloads what it missed
    const [syncKey, setSyncKey] = useState(0);

    const inChat = useMatch('/chat/:chatId');
    const inGroup = useMatch('/groups/:chatId');
    const inBlocked = useMatch('/blocked/:chatId');
    const activeId = (inChat || inGroup || inBlocked)?.params.chatId;

    // socket handlers read the latest values through this ref
    const latest = useRef({});
    useEffect(() => {
        latest.current = { user, notify, activeId, chats };
        navigateRef.current = navigate;
    });

    const requestId = useRef(0);

    const loadChats = useCallback(async () => {
        const id = ++requestId.current;

        try {
            const res = await apiInstance.get('/chat');
            // an older, slower reply must not replace a newer one
            if (id !== requestId.current) return;
            setChats(res.data.chats);
            setLoaded(true);
        } catch (error) {
            toast.error(errorMessage(error), { toastId: 'chats' });
        }
    }, []);

    useEffect(() => {
        const client = io(socketUrl, { withCredentials: true });
        const timers = new Map();

        const stopTyping = ({ chatId, userId }) => {
            clearTimeout(timers.get(chatId + userId));
            setTyping((old) => ({ ...old, [chatId]: (old[chatId] || []).filter((id) => id !== userId) }));
        };

        const setPresence = (userId, isOnline, lastSeen) => {
            setChats((old) => old.map((chat) => ({
                ...chat,
                members: chat.members.map((member) => member._id === userId ? { ...member, isOnline, lastSeen } : member)
            })));
        };

        const announce = (message) => {
            const { user, notify, activeId, chats } = latest.current;
            const fromMe = message.sender._id === user._id;

            if (fromMe || message.type === 'system') return;

            client.emit('message_delivered', { chatId: message.chatId });

            const reading = message.chatId === activeId && !document.hidden;

            if (reading || !notify || user.muted.includes(message.sender._id)) return;

            const chat = chats.find((item) => item._id === message.chatId);
            const from = chat?.isGroup ? `${message.sender.name} in ${chat.groupName}` : message.sender.name;
            const open = () => navigateRef.current(`/chat/${message.chatId}`);

            toast.info(`${from}: ${preview(message)}`, { toastId: message._id, onClick: open });

            if (window.Notification?.permission === 'granted' && document.hidden) {
                const note = new Notification(from, { body: preview(message), icon: '/favicon.svg', tag: message.chatId });
                note.onclick = () => { window.focus(); open(); };
            }
        };

        client.on('connect', () => {
            setConnected(true);
            setSyncKey((key) => key + 1);
            loadChats();
        });

        // the server closed the socket: stay connected only if the session is still valid
        const recheck = async () => {
            if (await refreshUser()) client.connect();
        };

        client.on('disconnect', (reason) => {
            setConnected(false);
            setTyping({});
            if (reason === 'io server disconnect') recheck();
        });

        client.on('connect_error', (error) => {
            setConnected(false);
            if (error.message === 'unauthorized') refreshUser();
        });

        client.on('receive_message', (message) => {
            announce(message);
            stopTyping({ chatId: message.chatId, userId: message.sender._id });
            loadChats();
        });
        client.on('message_updated', loadChats);
        // my own read receipt (this tab or another): refresh the unread counters
        client.on('message_seen', ({ userId }) => {
            if (userId === latest.current.user._id) loadChats();
        });
        client.on('chat_updated', () => {
            loadChats();
            refreshUser();
        });
        client.on('chat_cleared', loadChats);
        client.on('chat_removed', ({ chatId }) => {
            setChats((old) => old.filter((chat) => chat._id !== chatId));
            if (latest.current.activeId === chatId) navigateRef.current('/');
            loadChats();
        });
        client.on('user_online', ({ userId }) => setPresence(userId, true));
        client.on('user_offline', ({ userId, lastSeen }) => setPresence(userId, false, lastSeen));
        client.on('typing', ({ chatId, userId }) => {
            setTyping((old) => ({ ...old, [chatId]: [...new Set([...(old[chatId] || []), userId])] }));
            clearTimeout(timers.get(chatId + userId));
            // in case "stop_typing" never arrives
            timers.set(chatId + userId, setTimeout(() => stopTyping({ chatId, userId }), 4000));
        });
        client.on('stop_typing', stopTyping);

        setSocket(client);

        return () => {
            timers.forEach(clearTimeout);
            client.removeAllListeners();
            client.disconnect();
        };
    }, [loadChats, refreshUser]);

    const unreadTotal = chats.reduce((total, chat) => total + (chat.blockedByMe ? 0 : chat.unread), 0);

    useEffect(() => {
        document.title = unreadTotal ? `(${unreadTotal}) ChatSphere` : 'ChatSphere';
        return () => { document.title = 'ChatSphere'; };
    }, [unreadTotal]);

    const clearUnread = useCallback((chatId) => {
        setChats((old) => old.some((chat) => chat._id === chatId && chat.unread)
            ? old.map((chat) => chat._id === chatId ? { ...chat, unread: 0 } : chat)
            : old);
    }, []);

    // open (or create) the one-to-one chat with a user
    const openDirectChat = async (userId) => {
        try {
            const res = await apiInstance.post('/chat', { userId });
            await loadChats();
            navigate(`/chat/${res.data.chat._id}`);
        } catch (error) {
            toast.error(errorMessage(error));
        }
    };

    const typingNames = (chat) => (typing[chat._id] || [])
        .map((id) => chat.members.find((member) => member._id === id)?.name.split(' ')[0])
        .filter(Boolean);

    const details = (chat) => chatDetails(chat, user._id);

    return (
        <ChatContext.Provider value={{ socket, connected, chats, loaded, syncKey, loadChats, clearUnread, openDirectChat, typingNames, details, unreadTotal }}>
            {children}
        </ChatContext.Provider>
    )
}

export default ChatContextProvider
