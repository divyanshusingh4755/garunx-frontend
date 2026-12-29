import { paymentApiError } from "./paymentApiError";
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, Eye } from "lucide-react";

import axios from "../../api/axiosInstance";

import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";

import PermissionGuard from "../../components/RBAC/PermissionGuard";

import useListingSelection from "../../components/UI/Table/useListingSelection";

import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

import common from "../../styles/manageLayout.module.css";
import listing from "../../styles/listing.module.css";
import detail from "./withdrawalDetail.module.css";


const money = value =>
    typeof value === "number"
        ? new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
        }).format(value)
        : "—";


const date = value =>
    value
        ? new Date(value).toLocaleString("en-IN")
        : "—";


const idOf = value =>
    typeof value === "string"
        ? value
        : value?._id;


const fetchData = async (url, params) =>
    (
        await axios.get(url, {
            params,
            timeout: 30000,
        })
    ).data;


const ErrorBox = ({ q }) => (
    <div className={listing.errorState}>
        {paymentApiError(q.error)}

        <button
            type="button"
            className={common.secondaryBtn}
            onClick={() => q.refetch()}
        >
            Retry
        </button>
    </div>
);


const col = (header, key, render) => ({
    header,
    key,
    render,

    ...(key === "actions"
        ? {
            width: "90px",
        }
        : {
            minWidth: [
                "ownerId",
                "userId",
                "coordinator",
                "reference",
                "refundId",
            ].includes(key)
                ? "150px"
                : "105px",
        }),
});


const statuses = [
    "PENDING",
    "PROCESSING",
    "PAID",
    "FAILED",
    "PARTIAL_REFUND",
    "REFUNDED",
];


const profile = (id, name, role) =>
    idOf(id)
        ? (
            <Link
                className={listing.userLink}
                to={`/${role}/${idOf(id)}`}
            >
                {name || idOf(id)}
            </Link>
        )
        : "—";


const net = booking =>
    typeof booking.payment?.amountPaid ===
        "number" &&
        typeof booking.payment?.refundAmount ===
        "number"

        ? Math.round(
            (
                booking.payment.amountPaid -
                booking.payment.refundAmount
            ) * 100
        ) / 100

        : null;


export default function BookingPayments() {

    const [page, setPage] = useState(1);

    const [status, setStatus] = useState("");


    const {
        search: term,
        debouncedSearch: search,
        setSearch: setTerm,
        submitSearch,
    } = useDebouncedSearch({
        delay: 400,

        onSearch: () => {
            setPage(1);
        },
    });


    const q = useQuery({
        retry: false,

        queryKey: [
            "admin-booking-payments",
            page,
            status,
            search,
        ],

        queryFn: () =>
            fetchData("/booking", {
                page,

                limit: 17,

                paymentStatus:
                    status || undefined,

                searchTerm:
                    search || undefined,
            }),
    });


    const rows = q.data?.data || [];


    const selection = useListingSelection(
        rows,

        JSON.stringify([
            page,
            status,
            search,
        ]),

        q.isLoading ||
        q.isFetching ||
        q.isError
    );


    const link = booking => (
        <Link
            className={listing.userLink}
            to={`/booking/${booking._id}?tab=payment`}
        >
            {
                booking.bookingReference ||
                booking._id
            }
        </Link>
    );


    const columns = [
        selection.column,

        col(
            "Booking",
            "bookingReference",
            link
        ),

        col(
            "Customer",
            "userId",
            booking =>
                profile(
                    booking.userId,
                    booking.userId?.fullName,
                    "users"
                )
        ),

        col(
            "Coordinator",
            "coordinator",
            booking =>
                profile(
                    booking.coordinator
                        ?.coordinatorId ||
                    booking.assignment
                        ?.assignedCoordinatorId,

                    booking.coordinator?.fullName,

                    "coordinators"
                )
        ),

        col(
            "Payment status",
            "paymentStatus",
            booking =>
                booking.payment?.status || "—"
        ),

        col(
            "Booked total",
            "grandTotal",
            booking =>
                money(
                    booking.pricing?.grandTotal
                )
        ),

        col(
            "Paid",
            "paid",
            booking =>
                money(
                    booking.payment?.amountPaid
                )
        ),

        col(
            "Refunded",
            "refund",
            booking =>
                money(
                    booking.payment?.refundAmount
                )
        ),

        col(
            "Net received",
            "net",
            booking => money(net(booking))
        ),

        col(
            "Paid on",
            "paidAt",
            booking =>
                date(
                    booking.payment?.paidAt
                )
        ),

        col(
            "Actions",
            "actions",
            booking => (
                <Link
                    className={listing.userLink}
                    to={`/booking/${booking._id}?tab=payment`}
                    aria-label="View details"
                    title="View details"
                >
                    <Eye size={16} />
                </Link>
            )
        ),
    ];


    const handleExport = async () => {
        await selection.runExport(
            "/booking/payments/export",
            "bookingIds",
            "booking-payments"
        );
    };


    return (
        <main
            className={`${common.pageContainer} ${listing.page} ${detail.listPage}`}
        >
            <div className={common.header}>

                <h1 className={common.title}>
                    Booking Payments
                </h1>

                <div
                    className={`${common.actions} ${listing.actions}`}
                >
                    <SearchInput
                        value={term}
                        onChange={setTerm}
                        onSearch={submitSearch}
                        ariaLabel="Search booking payments"
                        maxLength={100}
                        className={listing.search}
                    />

                    <select
                        className={common.searchInput}
                        aria-label="Payment status"
                        value={status}
                        onChange={event => {
                            setStatus(
                                event.target.value
                            );

                            setPage(1);
                        }}
                    >
                        <option value="">
                            All payment statuses
                        </option>

                        {statuses.map(value => (
                            <option
                                key={value}
                                value={value}
                            >
                                {value}
                            </option>
                        ))}
                    </select>

                    <PermissionGuard
                        capabilities={[
                            "booking.read",
                            "booking.export",
                        ]}
                        match="ALL"
                    >
                        <button
                            type="button"
                            className={common.secondaryBtn}
                            disabled={selection.disabled}
                            title={selection.title}
                            onClick={handleExport}
                        >
                            <Download size={14} />

                            {selection.label}
                        </button>
                    </PermissionGuard>
                </div>
            </div>

            <div
                className={`${common.card} ${listing.card}`}
            >
                {q.isError ? (
                    <ErrorBox q={q} />
                ) : (
                    <div
                        className={`${listing.tableScroll} ${listing.selectionTable}`}
                    >
                        <Table
                            columns={columns}
                            data={rows}
                            loading={q.isLoading}
                        />
                    </div>
                )}

                <div
                    className={listing.paginationShell}
                >
                    <Pagination
                        currentPage={page}
                        totalPages={
                            q.data?.totalPages || 1
                        }
                        totalItems={
                            q.data?.total || 0
                        }
                        onPageChange={setPage}
                        itemName="bookings"
                    />
                </div>
            </div>
        </main>
    );
}