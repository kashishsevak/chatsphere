export const clock = (date) => new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export const dayLabel = (date) => {
    const day = new Date(date);
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);

    if (day.toDateString() === today.toDateString()) return 'Today';
    if (day.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return day.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
};

export const listTime = (date) => dayLabel(date) === 'Today' ? clock(date) : dayLabel(date);

export const lastSeenText = (date) => {
    if (!date) return 'Offline';
    const day = dayLabel(date);
    return `Last seen ${day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : day} at ${clock(date)}`;
};

export const MAX_FILE_SIZE = 5 * 1024 * 1024;
