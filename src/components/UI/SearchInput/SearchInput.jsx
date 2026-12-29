import React, { useRef } from "react";
import { Search, X } from "lucide-react";
import styles from "./searchInput.module.css";

const SearchInput = ({
    value = "",
    onChange,
    onSearch,
    placeholder = "Search...",
    ariaLabel = "Search",
    disabled = false,
    className = "",
    maxLength,
    fullWidth = false,
}) => {
    const inputRef = useRef(null);

    const handleClear = () => {
        onChange("");
        onSearch?.("");
        inputRef.current?.focus();
    };

    const handleKeyDown = (event) => {
        if (event.nativeEvent.isComposing) return;

        if (event.key === "Enter") {
            event.preventDefault();
            onSearch?.(value.trim())
        }

        if (event.key === "Escape") {
            event.preventDefault();
            handleClear();
        }
    }

    return (
        <div className={[styles.searchContainer, fullWidth ? styles.fullWidth : "", className].filter(Boolean).join(" ")} role="search">
            <Search
                size={17}
                className={styles.searchIcon}
                aria-hidden="true"
            />

            <input
                ref={inputRef}
                type="search"
                value={value}
                placeholder={placeholder}
                aria-label={ariaLabel}
                autoComplete="off"
                disabled={disabled}
                maxLength={maxLength}
                className={styles.searchInput}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={handleKeyDown}
            />

            {value.length > 0 && (
                <button
                    type="button"
                    className={styles.clearButton}
                    onClick={handleClear}
                    aria-label="Clear search"
                    title="Clear search"
                    disabled={disabled}
                >
                    <X size={15} aria-hidden="true" />
                </button>
            )}
        </div>
    )
}

export default SearchInput;