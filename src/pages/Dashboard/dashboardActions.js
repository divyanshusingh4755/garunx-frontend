import {
  UserCheck,
  ShieldCheck,
  Contact,
  CalendarClock,
  AlarmClock,
  Wallet,
  Network,
  MessageSquare,
  Star,
} from "lucide-react";

export const DASHBOARD_ACTIONS = [
  {
    key: "coordinatorApprovals",
    label: "Coordinator Approvals",
    description: "Verified coordinators awaiting approval",
    icon: UserCheck,
    priority: "warning",
    path: "/coordinators",
    permissions: ["coordinator.read", "coordinator.approve"],
  },

  {
    key: "customerKyc",
    label: "Customer KYC",
    description: "Submitted identity documents to verify",
    icon: ShieldCheck,
    priority: "warning",
    path: "/users",
    permissions: ["user.read", "user.verify_documents"],
  },

  {
    key: "coordinatorKyc",
    label: "Coordinator KYC",
    description: "Coordinator documents awaiting verification",
    icon: Contact,
    priority: "warning",
    path: "/coordinators",
    permissions: ["coordinator.read", "coordinator.verify_documents"],
  },

  {
    key: "unassignedBookings",
    label: "Unassigned Bookings",
    description: "Paid bookings awaiting coordinator allocation",
    icon: CalendarClock,
    priority: "warning",
    path: "/bookings",
    permissions: ["booking.read"],
  },

  {
    key: "overdueBookings",
    label: "Overdue Bookings",
    description: "Scheduled time passed without service starting",
    icon: AlarmClock,
    priority: "critical",
    path: "/bookings",
    permissions: ["booking.read"],
  },

  {
    key: "pendingWithdrawals",
    label: "Pending Withdrawals",
    description: "Withdrawal requests awaiting approval",
    icon: Wallet,
    priority: "warning",
    path: "/payments/withdrawals",
    permissions: ["wallet.withdrawal.read", "wallet.withdrawal.approve"],
  },

  {
    key: "researchInProgress",
    label: "Research In Progress",
    description: "Open family research requests",
    icon: Network,
    priority: "info",
    path: "/family-tree/research-requests",
    permissions: ["family_research.read", "family_research.update"],
  },

  {
    key: "activeQueries",
    label: "Active Queries",
    description: "Pending and ongoing support tickets",
    icon: MessageSquare,
    priority: "warning",
    path: "/queries",
    permissions: ["user_query.read"],
  },

  {
    key: "flaggedReviews",
    label: "Flagged Reviews",
    description: "Reviews requiring moderation",
    icon: Star,
    priority: "warning",
    path: "/manage-reviews",
    permissions: ["review.read_all", "review.moderate"],
  },
];
