import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

const useDebouncedSearch = ({
    initialValue = "",
    delay = 400,
    onSearch,
} = {}) => {
    const [search, setSearchValue] = useState(initialValue);

    const [debouncedSearch, setDebouncedSearch] = useState(
        initialValue.trim()
    );

    const timerRef = useRef(null);
    const searchRef = useRef(initialValue);
    const lastSearchRef = useRef(initialValue.trim());
    const onSearchRef = useRef(onSearch);

    useEffect(() => {
        onSearchRef.current = onSearch;
    }, [onSearch]);

    const cancelPendingSearch = useCallback(() => {
        if (timerRef.current !== null) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const submitSearch = useCallback(
        (value = searchRef.current) => {
            cancelPendingSearch();

            const normalizedValue = value.trim();

            if (normalizedValue === lastSearchRef.current) {
                return;
            }

            lastSearchRef.current = normalizedValue;

            setDebouncedSearch(normalizedValue);

            onSearchRef.current?.(normalizedValue);
        },
        [cancelPendingSearch]
    );

    const setSearch = useCallback(
        (value) => {
            searchRef.current = value;
            setSearchValue(value);

            cancelPendingSearch();

            if (!value.trim()) {
                submitSearch("");
                return;
            }

            timerRef.current = setTimeout(() => {
                submitSearch(value);
            }, delay);
        },
        [delay, cancelPendingSearch, submitSearch]
    );

    const clearSearch = useCallback(() => {
        setSearch("");
    }, [setSearch]);

    useEffect(() => {
        return cancelPendingSearch;
    }, [cancelPendingSearch]);

    return {
        search,
        debouncedSearch,
        setSearch,
        submitSearch,
        clearSearch,
    };
};

export default useDebouncedSearch;