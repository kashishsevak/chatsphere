import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || '/api';

const apiInstance = axios.create({
    baseURL: API_URL,
    // send the HTTP-only login cookie
    withCredentials: true
});

apiInstance.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && !error.config.url.startsWith('/auth/')) {
            window.dispatchEvent(new Event('session-expired'));
        }
        return Promise.reject(error);
    }
);

export const errorMessage = (error) =>
    error.response?.data?.message || 'Unable to reach the server. Please try again.';

export default apiInstance;
