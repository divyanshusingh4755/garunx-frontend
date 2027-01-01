import { formatDateTime } from "../../utils/dateTimeUtils";
import React, { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Check, CheckCheck, ArrowUpRight } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AuthContext } from "../../context/authContext";
import {
  fetchMyNotifications,
  fetchUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
} from "../../services/notificationServices";
import Table from "../../components/UI/Table/Table";
import Pagination from "../../components/UI/Pagination/Pagination";
import common from "../../styles/manageLayout.module.css";
import listing from "../../styles/listing.module.css";
import styles from "./allNotifications.module.css";
import SearchInput from "../../components/UI/SearchInput/SearchInput";
import useDebouncedSearch from "../../hooks/useDebouncedSearch";

import { NOTIFICATION_TYPES as types } from "./notificationRules.mjs";
// Only link references whose target type is established by the backend event.
const bookingCodes = new Set([
  "BOOKING_CONFIRMED",
  "BOOKING_ASSIGNMENT_REQUESTED",
  "BOOKING_ASSIGNED",
  "COORDINATOR_BOOKING_ASSIGNED",
  "BOOKING_RESCHEDULED",
  "COORDINATOR_BOOKING_RESCHEDULED",
  "BOOKING_CANCELLED",
  "COORDINATOR_BOOKING_CANCELLED",
  "BOOKING_STARTED",
  "BOOKING_COMPLETED",
  "PAYMENT_FAILED",
  "PAYMENT_REFUNDED",
]);
function recordPath(n) {
  if (!/^[a-f0-9]{24}$/i.test(n.referenceId || "")) return null;
  if (bookingCodes.has(n.templateCode)) return `/booking/${n.referenceId}`;
  return null;
}
export default function AllNotifications() {
  const { token, sessionKey } = useContext(AuthContext);
  const client = useQueryClient();
  const [tab, setTab] = useState("all");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);

  const {
    search,
    debouncedSearch: appliedSearch,
    setSearch,
    submitSearch,
  } = useDebouncedSearch({
    delay: 400,

    onSearch: () => {
      setPage(1);
    },
  });
  const scope = ["personal-notifications", sessionKey];
  const count = useQuery({
    queryKey: [...scope, "count"],
    queryFn: fetchUnreadNotificationCount,
    enabled: !!token,
    refetchInterval: 30000,
    retry: 1,
  });
  const requestParams = {
    page,
    limit: 20,

    ...(tab !== "all" && {
      isRead: tab === "read",
    }),

    ...(type && {
      type,
    }),

    ...(appliedSearch && {
      searchTerm: appliedSearch,
    }),
  };

  const list = useQuery({
    queryKey: [...scope, "inbox", page, tab, type, appliedSearch],

    queryFn: async () => {
      const response = await fetchMyNotifications(requestParams);
      const lastPage = Math.max(1, response?.pagination?.totalPages ?? 1);
      return page > lastPage
        ? fetchMyNotifications({ ...requestParams, page: lastPage })
        : response;
    },

    enabled: !!token,

    refetchInterval: 30000,

    retry: 1,
  });
  const action = useMutation({
    mutationFn: (id) => (id ? markNotificationRead(id) : markAllNotificationsRead()),
    onSuccess: () => client.invalidateQueries({ queryKey: scope }),
  });
  const totalPages = Math.max(1, list.data?.pagination?.totalPages ?? 1);

  const totalItems = list.data?.pagination?.total ?? 0;

  const pageToShow = Math.min(page, totalPages);

  const unread = count.isError
    ? list.isError
      ? undefined
      : list.data?.unreadCount
    : (count.data?.unreadCount ?? list.data?.unreadCount);

  const rows = list.data?.notifications ?? [];

  const columns = [
    {
      header: "Notification",
      key: "title",
      render: (n) => (
        <div className={styles.notification}>
          <Bell size={17} className={!n.isRead ? styles.unreadIcon : styles.readIcon} />
          <div>
            <strong>{n.title}</strong>
            <p>{n.message}</p>
          </div>
        </div>
      ),
    },
    { header: "Type", key: "type", width: "110px" },
    {
      header: "Status",
      key: "isRead",
      width: "90px",
      render: (n) => (
        <span className={n.isRead ? styles.read : styles.unread}>
          {n.isRead ? "Read" : "Unread"}
        </span>
      ),
    },
    {
      header: "Received At",
      key: "createdAt",
      width: "175px",
      render: (n) => formatDateTime(n.createdAt),
    },
    {
      header: "Actions",
      key: "actions",
      width: "100px",
      render: (n) => (
        <div className={styles.rowActions}>
          {!n.isRead && (
            <button
              type="button"
              title="Mark as read"
              aria-label={`Mark ${n.title} as read`}
              disabled={action.isPending}
              onClick={() => action.mutate(n._id)}
            >
              <Check size={17} />
            </button>
          )}
          {recordPath(n) && (
            <Link
              to={recordPath(n)}
              title="View booking"
              aria-label={`View booking for ${n.title}`}
            >
              <ArrowUpRight size={17} />
            </Link>
          )}
        </div>
      ),
    },
  ];
  return (
    <div className={`${common.pageContainer} ${listing.page}`}>
      <div className={common.header}>
        <h1 className={common.title}>All Notifications</h1>
        <div className={`${common.actions} ${listing.actions}`}>
          <SearchInput
            value={search}
            onChange={setSearch}
            onSearch={submitSearch}
            placeholder="Search..."
            ariaLabel="Search notifications"
            maxLength={200}
            className={listing.search}
          />
          <select
            className={styles.select}
            aria-label="Notification type"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All types</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={common.secondaryBtn}
            disabled={!unread || action.isPending}
            onClick={() => action.mutate(null)}
          >
            <CheckCheck size={16} /> Mark all as read
          </button>
        </div>
      </div>
      <div className={common.tabs} aria-label="Read status">
        {[
          ["all", "All"],
          ["unread", `Unread${unread === undefined ? "" : ` (${unread})`}`],
          ["read", "Read"],
        ].map(([key, label]) => (
          <button
            type="button"
            key={key}
            aria-pressed={tab === key}
            className={tab === key ? common.tabActive : common.tab}
            onClick={() => {
              setTab(key);
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={`${common.card} ${listing.card}`}>
        {count.isError && !list.isError && (
          <div role="alert" className={listing.errorState}>
            Unread count refresh failed.{" "}
            <button type="button" className={common.secondaryBtn} onClick={() => count.refetch()}>
              Retry count
            </button>
          </div>
        )}
        {action.isError && (
          <div role="alert" className={listing.errorState}>
            {action.error?.response?.data?.message ||
              "Unable to update notification. Please try again."}
          </div>
        )}
        {list.isError ? (
          <div role="alert" className={listing.errorState}>
            Unable to load notifications.{" "}
            <button
              className={common.secondaryBtn}
              onClick={() => {
                list.refetch();
                count.refetch();
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <div className={`${listing.tableScroll} ${styles.table}`}>
            <Table columns={columns} data={rows} loading={list.isLoading} />
          </div>
        )}
        {appliedSearch && list.isSuccess && !list.isFetching && (
          <p className={styles.searchNote}>
            {totalItems} matching {totalItems === 1 ? "notification" : "notifications"}.
          </p>
        )}
        {!list.isError && (
          <div className={listing.paginationShell}>
            <Pagination
              currentPage={pageToShow}
              totalPages={totalPages}
              totalItems={totalItems}
              onPageChange={setPage}
              itemName="Notifications"
            />
          </div>
        )}
      </div>
    </div>
  );
}
