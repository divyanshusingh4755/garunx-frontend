export const formatStatus = (value) => {
    if (!value) return "—";
    return String(value).toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
};

export const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value?.$date || value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

export const formatDateTime = (value) => {
    if (!value) return "—";

    const date = new Date(value?.$date || value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    });
};

export const formatAmount = (amount, currency = "INR") => {
    if (amount == null) return "—";
    return new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(amount);
};

export const getEntityId = (entity) => {
    if (!entity) return null;

    if (typeof entity === "string") {
        return entity;
    }

    const id = entity._id ?? entity.id ?? entity.$oid;

    if (typeof id === "string") {
        return id;
    }

    return id?.$oid || null;
};

export const getEntityName = (entity) => {
    return entity?.fullName || getEntityId(entity) || "—";
};
