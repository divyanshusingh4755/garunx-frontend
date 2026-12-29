const normalizeSearchValue = (value) => {
    if (value === null || value === undefined) {
        return "";
    }

    return String(value)
        .trim()
        .toLowerCase();
};


const getDisplayName = (value) => {
    if (typeof value === "string") {
        return value;
    }

    return value?.name || "";
};


const matchesValues = (values, searchTerm) => {
    const term = normalizeSearchValue(searchTerm);

    if (!term) {
        return true;
    }

    return values.some(value =>
        normalizeSearchValue(value).includes(term)
    );
};


export const matchesLocationSearch = (
    location,
    searchTerm
) => {
    const city =
        getDisplayName(location.city) ||
        location.cityName ||
        "";

    const state =
        getDisplayName(location.state) ||
        location.stateName ||
        "";

    return matchesValues(
        [
            location.name,
            city,
            state,
            location.country,
            location.pincode,
            location.fullAddress,
            location.id,
            location._id?.$oid || location._id,

            [
                location.name,
                city,
                state,
                location.pincode,
            ]
                .filter(Boolean)
                .join(" "),
        ],
        searchTerm
    );
};


export const matchesTierSearch = (
    tier,
    searchTerm
) => {
    return matchesValues(
        [
            tier.name,
            tier.tierName,
            tier.tierReference,
            tier.id,
            tier._id?.$oid || tier._id,
        ],
        searchTerm
    );
};


export const formatLocationOption = (location) => {
    if (!location) {
        return "";
    }

    const city =
        getDisplayName(location.city) ||
        location.cityName ||
        "";

    const state =
        getDisplayName(location.state) ||
        location.stateName ||
        "";

    const parts = [
        location.name,
        city,
        state,
        location.pincode,
    ]
        .filter(Boolean)
        .map(String);

    const uniqueParts = parts.filter(
        (value, index) =>
            parts.findIndex(
                part =>
                    part.toLowerCase() ===
                    value.toLowerCase()
            ) === index
    );

    return uniqueParts.join(", ");
};