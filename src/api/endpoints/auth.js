const AUTH_ENDPOINTS = {
  LOGIN: "/auth/login",
  FORGOT_PASSWORD: "/auth/forgot-password",
  RESEND_OTP: "/auth/resend-otp",
  VERIFY_OTP: "/auth/verify-otp",
  RESET_PASSWORD: "/auth/reset-password",
  UPLOAD_MULTIPLE: "/auth/upload-multiple",
  REGISTER: "/auth/register",
  CREATE_ADMIN: "/auth/admin",
  ADMIN_APPLICATIONS: "/auth/admin/applications",
  ADMIN_APPLICATION_DECISION: (id) => `/auth/admin/applications/${id}/decision`,
};

export default AUTH_ENDPOINTS;
