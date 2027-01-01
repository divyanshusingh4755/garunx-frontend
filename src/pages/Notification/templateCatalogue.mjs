// Generated from the current backend template catalogue (AUTH-V1 to V6 baseline).
// Only policy, field names and variable names; no notification content.
export default {
  "AUTH_SECURITY_SESSION_REVOKED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "AUTH_PASSWORD_UPDATED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "action"
    ]
  },
  "AUTH_ACCOUNT_STATUS_CHANGED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "accountStatus"
    ]
  },
  "AUTH_VERIFICATION_STATUS_CHANGED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "verificationType",
      "status",
      "details"
    ]
  },
  "AUTH_COORDINATOR_APPROVAL_CHANGED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "status",
      "details"
    ]
  },
  "AUTH_WELCOME": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "AUTH_COORDINATOR_WELCOME": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "AUTH_COORDINATOR_PENDING_ADMIN": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "AUTH_ADMIN_CREATED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "AUTH_ADMIN_APPLICATION_PENDING": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "BOOKING_CONFIRMED": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "scheduledAt"
    ]
  },
  "BOOKING_ASSIGNMENT_REQUESTED": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "scheduledAt",
      "responseDeadlineAt"
    ]
  },
  "BOOKING_ASSIGNED": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "scheduledAt"
    ]
  },
  "BOOKING_RESCHEDULED": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "scheduledAt",
      "reason"
    ]
  },
  "COORDINATOR_BOOKING_RESCHEDULED": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "scheduledAt",
      "reason"
    ]
  },
  "BOOKING_CANCELLED": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "reason"
    ]
  },
  "COORDINATOR_BOOKING_CANCELLED": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "reason"
    ]
  },
  "BOOKING_STARTED": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference"
    ]
  },
  "BOOKING_COMPLETED": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference"
    ]
  },
  "PAYMENT_FAILED": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "reason"
    ]
  },
  "PAYMENT_REFUNDED": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "refundedAmount",
      "bookingReference",
      "paymentStatus",
      "reason"
    ]
  },
  "COORDINATOR_BOOKING_ASSIGNED": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "scheduledAt"
    ]
  },
  "BOOKING_24_HOUR_REMINDER": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "scheduledAt"
    ]
  },
  "COORDINATOR_BOOKING_24_HOUR_REMINDER": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "scheduledAt"
    ]
  },
  "PAYMENT_EXPIRY_REMINDER": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "paymentExpiresAt"
    ]
  },
  "REFERRAL_COUPON_ASSIGNED": {
    "type": "SYSTEM",
    "category": "PROMOTIONAL",
    "preferenceMode": "OPTIONAL",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "couponName",
      "couponCode",
      "discountText",
      "validityText"
    ]
  },
  "COUPON_ASSIGNED": {
    "type": "SYSTEM",
    "category": "PROMOTIONAL",
    "preferenceMode": "OPTIONAL",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "couponName",
      "couponCode",
      "discountText",
      "validityText"
    ]
  },
  "PUBLIC_COUPON_PROMOTION": {
    "type": "SYSTEM",
    "category": "PROMOTIONAL",
    "preferenceMode": "OPTIONAL",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_RESEARCH_REQUEST_CREATED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount"
    ]
  },
  "FAMILY_RESEARCH_PAYMENT_CONFIRMED": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount"
    ]
  },
  "FAMILY_RESEARCH_PAID_ADMIN": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_RESEARCH_COMPLETED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_RESEARCH_CANCELLED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_RESEARCH_REFUND_PENDING": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount"
    ]
  },
  "FAMILY_RESEARCH_REFUND_PENDING_ADMIN": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_TREE_MEMBER_ADDED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "fullName",
      "actorLabel",
      "bookingContext"
    ]
  },
  "FAMILY_TREE_MEMBER_UPDATED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "fullName",
      "actorLabel",
      "bookingContext",
      "changedFields"
    ]
  },
  "FAMILY_TREE_MEMBER_DELETED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "fullName",
      "actorLabel",
      "bookingContext",
      "reason"
    ]
  },
  "FAMILY_TREE_MEMBER_RESTORED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "fullName",
      "actorLabel",
      "bookingContext"
    ]
  },
  "FAMILY_TREE_INVITATION_RECEIVED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_TREE_INVITATION_ACCEPTED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_TREE_INVITATION_REJECTED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_TREE_INVITATION_ACCESS_GRANTED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_TREE_JOIN_REQUEST_RECEIVED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_TREE_JOIN_REQUEST_SUBMITTED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_TREE_JOIN_REQUEST_APPROVED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "FAMILY_TREE_JOIN_REQUEST_REJECTED": {
    "type": "SYSTEM",
    "category": "SYSTEM",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "QUERY_ADMIN_REPLIED": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "queryReference",
      "subject"
    ]
  },
  "QUERY_REQUESTER_REPLIED": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "queryReference",
      "subject"
    ]
  },
  "QUERY_ASSIGNED": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "queryReference",
      "subject"
    ]
  },
  "QUERY_RESOLVED": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "queryReference",
      "subject"
    ]
  },
  "QUERY_REJECTED": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "queryReference",
      "subject",
      "reason"
    ]
  },
  "QUERY_REOPENED": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "queryReference",
      "subject"
    ]
  },
  "QUERY_DELETED": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "queryReference",
      "subject",
      "reason"
    ]
  },
  "QUERY_CREATED": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "QUERY_NEW_ADMIN": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "QUERY_UNASSIGNED_REPLY": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "QUERY_IN_PROGRESS": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "REVIEW_RECEIVED": {
    "type": "REVIEW",
    "category": "REVIEW",
    "preferenceMode": "OPTIONAL",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "rating",
      "bookingReference"
    ]
  },
  "REVIEW_REMOVED_BY_ADMIN": {
    "type": "REVIEW",
    "category": "REVIEW",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "reason"
    ]
  },
  "REVIEW_HIDDEN": {
    "type": "REVIEW",
    "category": "REVIEW",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "REVIEW_UNPUBLISHED": {
    "type": "REVIEW",
    "category": "REVIEW",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "REVIEW_PUBLISHED": {
    "type": "REVIEW",
    "category": "REVIEW",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  },
  "WALLET_COORDINATOR_EARNING": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount",
      "transactionReference"
    ]
  },
  "WALLET_ADMIN_CREDIT": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount",
      "transactionReference"
    ]
  },
  "WALLET_ADMIN_DEBIT": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount",
      "transactionReference"
    ]
  },
  "WALLET_FAMILY_RESEARCH_REFUND": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount",
      "transactionReference"
    ]
  },
  "WALLET_WITHDRAWAL_REVERSAL": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount",
      "transactionReference"
    ]
  },
  "WITHDRAWAL_REQUESTED": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount",
      "withdrawalReference"
    ]
  },
  "WITHDRAWAL_APPROVED": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount",
      "withdrawalReference"
    ]
  },
  "WITHDRAWAL_PROCESSING": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount",
      "withdrawalReference"
    ]
  },
  "WITHDRAWAL_PAID": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount",
      "withdrawalReference"
    ]
  },
  "WITHDRAWAL_REJECTED": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount",
      "withdrawalReference"
    ]
  },
  "WITHDRAWAL_CANCELLED": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "amount",
      "withdrawalReference"
    ]
  },
  "WITHDRAWAL_PENDING_ADMIN": {
    "type": "PAYMENT",
    "category": "PAYMENT",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "withdrawalReference"
    ]
  },
  "BOOKING_LIFECYCLE": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "message"
    ]
  },
  "BOOKING_REVIEW_REQUIRED": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference"
    ]
  },
  "BOOKING_2_HOUR_REMINDER": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "scheduledAt"
    ]
  },
  "COORDINATOR_BOOKING_2_HOUR_REMINDER": {
    "type": "BOOKING",
    "category": "BOOKING",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": [
      "bookingReference",
      "scheduledAt"
    ]
  },
  "HOMEPAGE_ENQUIRY_CREATED": {
    "type": "QUERY",
    "category": "QUERY",
    "preferenceMode": "REQUIRED",
    "requiredFields": [
      "title",
      "message",
      "emailSubject",
      "emailBody",
      "pushTitle",
      "pushMessage"
    ],
    "variables": []
  }
};
