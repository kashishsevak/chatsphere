import React, { useCallback, useEffect, useState } from 'react'
import UserContext from './UserContext'
import apiInstance from '../../api/apiInstance'

// localStorage can be blocked by the browser, so reads and writes are guarded
const read = (key, fallback) => {
    try {
        return localStorage.getItem(key) || fallback;
    } catch {
        return fallback;
    }
};

const write = (key, value) => {
    try {
        localStorage.setItem(key, value);
    } catch {
        // the setting simply lasts until the page is closed
    }
};

const UserContextProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [theme, setTheme] = useState(() => read('theme', 'light'));
    const [notify, setNotify] = useState(() => read('notifications', 'on') === 'on');

    // the cookie is HTTP-only, so ask the server who is logged in
    const refreshUser = useCallback(async () => {
        try {
            const res = await apiInstance.get('/auth/me');
            setUser(res.data.user);
            return true;
        } catch (error) {
            if (error.response?.status === 401) setUser(null);
            return false;
        }
    }, []);

    useEffect(() => {
        refreshUser().finally(() => setLoading(false));
    }, [refreshUser]);

    useEffect(() => {
        const expired = () => setUser(null);
        window.addEventListener('session-expired', expired);
        return () => window.removeEventListener('session-expired', expired);
    }, []);

    useEffect(() => {
        document.documentElement.dataset.bsTheme = theme;
        write('theme', theme);
    }, [theme]);

    useEffect(() => {
        write('notifications', notify ? 'on' : 'off');
    }, [notify]);

    const logout = async () => {
        await apiInstance.post('/auth/logout');
        setUser(null);
    };

    const toggleTheme = () => setTheme((old) => old === 'light' ? 'dark' : 'light');

    return (
        <UserContext.Provider value={{ user, setUser, loading, refreshUser, logout, theme, toggleTheme, notify, setNotify }}>
            {children}
        </UserContext.Provider>
    )
}

export default UserContextProvider
