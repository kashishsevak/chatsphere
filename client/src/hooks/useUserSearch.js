import { useEffect, useState } from 'react'
import apiInstance, { errorMessage } from '../api/apiInstance'

// searches by name or email shortly after the user stops typing
const useUserSearch = (term) => {
    const [result, setResult] = useState({ term: '', users: [], error: '' });
    const search = term.trim();

    useEffect(() => {
        if (!search) return;

        let ignore = false;

        const timer = setTimeout(async () => {
            try {
                const res = await apiInstance.get('/user', { params: { search } });
                if (!ignore) setResult({ term: search, users: res.data.users, error: '' });
            } catch (error) {
                if (!ignore) setResult({ term: search, users: [], error: errorMessage(error) });
            }
        }, 300);

        return () => {
            ignore = true;
            clearTimeout(timer);
        };
    }, [search]);

    const ready = result.term === search;

    return {
        users: search && ready ? result.users : [],
        searching: Boolean(search) && !ready,
        error: search && ready ? result.error : ''
    };
};

export default useUserSearch;
