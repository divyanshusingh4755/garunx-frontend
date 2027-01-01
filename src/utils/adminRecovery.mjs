// The backend issues a short-lived, single-use grant, not another OTP.
export const RECOVERY_COOLDOWN_MS = 60_000;
export const validResetGrant = (data) =>
  data?.role === "ADMIN" &&
  data.isResetVerified === true &&
  typeof data.userId === "string" &&
  /^[a-f0-9]{24}$/i.test(data.userId) &&
  typeof data.resetToken === "string" &&
  /^[a-f0-9]{64}$/.test(data.resetToken);

export const validRecoveryPassword = (password) =>
  password.length >= 8 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password);
