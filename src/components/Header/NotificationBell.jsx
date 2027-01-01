import { formatDateTime } from "../../utils/dateTimeUtils";
import React, { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Check, Trash2, X } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AuthContext } from "../../context/authContext";
import {
  fetchMyNotifications,
  fetchUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  deleteMyNotification,
} from "../../services/notificationServices";
import styles from "./header.module.css";

export default function NotificationBell() {
  const { token, sessionKey } = useContext(AuthContext);
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const client = useQueryClient();
  // Scope cache to the authenticated session; never share personal data across logins.
  const scope = ["personal-notifications", sessionKey];
  const count = useQuery({
    queryKey: [...scope, "count"],
    queryFn: fetchUnreadNotificationCount,
    enabled: !!token,
    refetchInterval: 30000,
    retry: 1,
  });
  const list = useQuery({
    queryKey: [...scope, "list", page, unreadOnly],

    queryFn: async () => {
      const params = {
        page,
        limit: 10,
        ...(unreadOnly && { isRead: false }),
      };
      const response = await fetchMyNotifications(params);
      const lastPage = Math.max(1, response?.pagination?.totalPages ?? 1);
      return page > lastPage
        ? fetchMyNotifications({ ...params, page: lastPage })
        : response;
    },

    enabled: !!token && open,

    refetchInterval: open ? 30000 : false,

    retry: 1,
  });
  const action = useMutation({
    mutationFn: ({ kind, id }) =>
      kind === "all"
        ? markAllNotificationsRead()
        : kind === "delete"
          ? deleteMyNotification(id)
          : markNotificationRead(id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: scope });
    },
  });
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const unread = count.isError
    ? list.isError
      ? undefined
      : list.data?.unreadCount
    : (count.data?.unreadCount ?? list.data?.unreadCount);
  const rows = list.data?.notifications ?? [];
  const totalPages = Math.max(1, list.data?.pagination?.totalPages ?? 1);
  const pageToShow = Math.min(page, totalPages);
  return (
    <div className={styles.notificationRoot} ref={root}>
      <button
        ref={trigger}
        type="button"
        className={`${styles.profileCircle} ${styles.bellButton}`}
        aria-label={`Notifications${unread !== undefined ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        aria-controls="header-notifications"
        onClick={() => {
          if (!open) {
            setPage(1);
            action.reset();
            count.refetch();
          }
          setOpen(!open);
        }}
      >
        <Bell size={20} strokeWidth={2.5} />
        {unread > 0 && <span className={styles.unreadBadge}>{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <section
          id="header-notifications"
          className={styles.notificationPanel}
          aria-label="Personal notifications"
        >
          <div className={styles.notificationHeading}>
            <div>
              <strong>Notifications</strong>
              <small>
                {unread === undefined ? "Unread count unavailable" : `${unread} unread`}
              </small>
            </div>
            <button
              type="button"
              aria-label="Close notifications"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
              }}
            >
              <X size={18} />
            </button>
          </div>
          <div className={styles.notificationToolbar}>
            <div>
              {[false, true].map((value) => (
                <button
                  type="button"
                  key={String(value)}
                  aria-pressed={unreadOnly === value}
                  className={unreadOnly === value ? styles.selectedFilter : ""}
                  onClick={() => {
                    setUnreadOnly(value);
                    setPage(1);
                  }}
                >
                  {value ? "Unread" : "All"}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={!unread || action.isPending}
              onClick={() => action.mutate({ kind: "all" })}
            >
              Mark all as read
            </button>
          </div>
          {count.isError && !list.isError && (
            <p role="alert" className={styles.notificationStatus}>
              Unread count refresh failed.{" "}
              <button type="button" onClick={() => count.refetch()}>
                Retry count
              </button>
            </p>
          )}
          {action.isError && (
            <p role="alert" className={styles.notificationStatus}>
              {action.error?.response?.data?.message ||
                "Unable to update notification. Please try again."}
            </p>
          )}
          <div className={styles.notificationList}>
            {list.isLoading ? (
              <p className={styles.notificationStatus}>Loading notifications…</p>
            ) : list.isError ? (
              <div className={styles.notificationStatus} role="alert">
                Unable to load notifications.{" "}
                <button
                  type="button"
                  onClick={() => {
                    list.refetch();
                    count.refetch();
                  }}
                >
                  Retry
                </button>
              </div>
            ) : !rows.length ? (
              <p className={styles.notificationStatus}>
                {unreadOnly ? "No unread notifications." : "No notifications yet."}
              </p>
            ) : (
              rows.map((n) => (
                <article
                  key={n._id}
                  className={`${styles.notificationRow} ${!n.isRead ? styles.unreadRow : ""}`}
                >
                  <div className={styles.notificationText}>
                    <strong>{n.title}</strong>
                    <p>{n.message}</p>
                    <small>{formatDateTime(n.createdAt, "")}</small>
                  </div>
                  <div className={styles.notificationActions}>
                    {!n.isRead && (
                      <button
                        type="button"
                        title="Mark as read"
                        aria-label={`Mark ${n.title} as read`}
                        disabled={action.isPending}
                        onClick={() => action.mutate({ kind: "read", id: n._id })}
                      >
                        <Check size={16} />
                      </button>
                    )}
                    <button
                      type="button"
                      title="Delete notification"
                      aria-label={`Delete ${n.title}`}
                      disabled={action.isPending}
                      onClick={() => action.mutate({ kind: "delete", id: n._id })}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
          {totalPages > 1 && (
            <div className={styles.notificationFooter}>
              <button
                type="button"
                disabled={pageToShow <= 1 || list.isFetching}
                onClick={() => setPage(Math.max(1, pageToShow - 1))}
              >
                Previous
              </button>
              <span>
                {pageToShow} / {totalPages}
              </span>
              <button
                type="button"
                disabled={pageToShow >= totalPages || list.isFetching}
                onClick={() => setPage(Math.min(totalPages, pageToShow + 1))}
              >
                Next
              </button>
            </div>
          )}
          <div className={styles.notificationFooter}>
            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className={styles.viewAllNotifications}
            >
              View All Notifications
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
