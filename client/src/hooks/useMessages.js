import { useCallback, useContext, useEffect, useState } from 'react'
import { toast } from 'react-toastify'
import apiInstance, { errorMessage } from '../api/apiInstance'
import ChatContext from '../context/chat/ChatContext'

const union = (a, b) => [...new Set([...a, ...b])];

// adds new or changed messages; receipts only ever grow
const merge = (old, incoming) => {
    const all = new Map(old.map((message) => [message._id, message]));

    for (const message of incoming) {
        const known = all.get(message._id);

        all.set(message._id, known ? {
            ...message,
            important: message.important ?? known.important,
            readBy: union(known.readBy, message.readBy),
            deliveredTo: union(known.deliveredTo, message.deliveredTo)
        } : message);
    }

    return [...all.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
};

// history and live updates of one conversation
const useMessages = (chatId) => {
    const { socket, syncKey, clearUnread } = useContext(ChatContext);
    const [messages, setMessages] = useState([]);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(true);

    const markSeen = useCallback(() => {
        if (document.hidden || !socket?.connected) return;
        socket.emit('message_seen', { chatId });
        clearUnread(chatId);
    }, [socket, chatId, clearUnread]);

    useEffect(() => {
        let ignore = false;

        const load = async () => {
            try {
                const res = await apiInstance.get(`/message/${chatId}`);
                if (ignore) return;

                setMessages((old) => {
                    // after a long disconnect the pages no longer touch, so start again
                    const overlaps = res.data.messages.some((item) => old.some((known) => known._id === item._id));
                    return merge(res.data.hasMore && !overlaps ? [] : old, res.data.messages);
                });
                setHasMore(res.data.hasMore);
                markSeen();
            } catch (error) {
                if (!ignore) toast.error(errorMessage(error));
            } finally {
                if (!ignore) setLoading(false);
            }
        };

        load();

        return () => { ignore = true; };
    }, [chatId, syncKey, markSeen]);

    useEffect(() => {
        if (!socket) return;

        const receive = (message) => {
            if (message.chatId !== chatId) return;
            setMessages((old) => merge(old, [message]));
            markSeen();
        };

        const update = (message) => {
            setMessages((old) => old.some((item) => item._id === message._id) ? merge(old, [message]) : old);
        };

        const receipts = (field) => ({ chatId: id, userId, messageIds }) => {
            if (id !== chatId) return;
            const ids = new Set(messageIds);
            setMessages((old) => old.map((item) => ids.has(item._id)
                ? { ...item, [field]: union(item[field], [userId]) }
                : item));
        };

        const seen = receipts('readBy');
        const delivered = receipts('deliveredTo');

        const marked = ({ messageId, important }) => {
            setMessages((old) => old.map((item) => item._id === messageId ? { ...item, important } : item));
        };

        const cleared = async (data) => {
            if (data.chatId !== chatId) return;
            try {
                const res = await apiInstance.get(`/message/${chatId}`);
                setMessages(res.data.messages);
                setHasMore(res.data.hasMore);
            } catch (error) {
                toast.error(errorMessage(error));
            }
        };

        socket.on('message_important', marked);
        socket.on('chat_cleared', cleared);
        socket.on('receive_message', receive);
        socket.on('message_updated', update);
        socket.on('message_seen', seen);
        socket.on('message_delivered', delivered);
        document.addEventListener('visibilitychange', markSeen);

        return () => {
            socket.off('message_important', marked);
            socket.off('chat_cleared', cleared);
            socket.off('receive_message', receive);
            socket.off('message_updated', update);
            socket.off('message_seen', seen);
            socket.off('message_delivered', delivered);
            document.removeEventListener('visibilitychange', markSeen);
        };
    }, [socket, chatId, markSeen]);

    const loadOlder = async () => {
        try {
            const res = await apiInstance.get(`/message/${chatId}`, { params: { before: messages[0].createdAt } });
            setMessages((old) => merge(old, res.data.messages));
            setHasMore(res.data.hasMore);
        } catch (error) {
            toast.error(errorMessage(error));
        }
    };

    // shows my own message at once, without waiting for the socket echo
    const addMessage = (message) => setMessages((old) => merge(old, [message]));

    return { messages, hasMore, loading, loadOlder, addMessage };
};

export default useMessages;
