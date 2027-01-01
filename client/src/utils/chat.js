// name, picture and status shown for a chat
export const chatDetails = (chat, myId) => {
    if (chat.isGroup) {
        return { name: chat.groupName, avatar: chat.groupAvatar, isGroup: true, online: false };
    }

    const other = chat.members.find((member) => member._id !== myId) || { name: 'Unknown user' };

    return { ...other, id: other._id, isGroup: false, online: other.isOnline };
};

export const preview = (message) => {
    if (!message) return 'No messages yet';
    if (message.isDeleted) return 'Message deleted';
    if (message.content) return message.content;
    return message.type === 'image' ? '📷 Photo' : '📎 File';
};

// which tick to show under my own message
export const receipt = (message) => {
    const everyone = (list) => message.recipients.length > 0 && message.recipients.every((id) => list.includes(id));

    if (everyone(message.readBy)) return 'seen';
    if (everyone(message.deliveredTo)) return 'delivered';
    return 'sent';
};
