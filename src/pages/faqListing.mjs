import {
    collectPages,
    sortRows,
} from "./listingBatch.mjs";

import { fetchFAQs } from "../services/faqServices";

export const FAQ_LIST_QUERY_KEY = [
    "faqs",
    "complete-list",
];

const QUERY_REASON_TYPES = new Set([
    "User_Query",
    "Coordinator_Query",
]);

export const fetchCompleteFAQList = () =>
    collectPages(fetchFAQs, {
        sortBy: "displayOrder",
        sortOrder: "asc",
    });

export const isQueryReason = (item) =>
    QUERY_REASON_TYPES.has(item.faqType);

export const filterFAQList = (
    rows,
    {
        searchTerm = "",
        status = "All",
        sortConfig = {
            key: "displayOrder",
            direction: "asc",
        },
    } = {}
) => {
    const term = searchTerm
        .trim()
        .toLowerCase();

    const filtered = rows.filter(item => {
        // Status filter.
        if (
            status === "Active" &&
            item.isActive === false
        ) {
            return false;
        }

        if (
            status === "Inactive" &&
            item.isActive !== false
        ) {
            return false;
        }

        if (!term) {
            return true;
        }

        // Search all relevant FAQ fields.
        const searchableValues = [
            item.name,
            item.question,
            item.answer,
            item.faqType,
            item.faqType?.replaceAll("_", " "),
            item.displayOrder,
            item._id?.$oid || item._id,
            item.isActive === false
                ? "Inactive"
                : "Active",
        ];

        return searchableValues.some(value =>
            String(value ?? "")
                .toLowerCase()
                .includes(term)
        );
    });

    return sortRows(
        filtered,
        sortConfig
    );
};