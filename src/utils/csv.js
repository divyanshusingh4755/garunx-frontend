export const escapeCsv = (value) => {
    if (value === null || value === undefined) {
        return "";
    }

    if (
        typeof value === "number" &&
        Number.isFinite(value)
    ) {
        return String(value);
    }

    let text;

    if (value instanceof Date) {
        text = value.toISOString();
    } else if (typeof value === "object") {
        text = String(
            value.$oid ??
            value.$date ??
            JSON.stringify(value)
        );
    } else {
        text = String(value);
    }

    let prefixIndex = 0;
    while (prefixIndex < text.length) {
        const code = text.charCodeAt(prefixIndex);
        if (code > 32 && code !== 127 && code !== 0xFEFF) {
            break;
        }
        prefixIndex += 1;
    }

    const dangerousCharacters = "=+-@＝＋－＠";
    if (
        text.length > 0 &&
        (dangerousCharacters.includes(text[prefixIndex]) ||
            text.charCodeAt(0) === 9 ||
            text.charCodeAt(0) === 10 ||
            text.charCodeAt(0) === 13)
    ) {
        text = `'${text}`;
    }

    return `"${text.replace(/"/g, '""')}"`;
};