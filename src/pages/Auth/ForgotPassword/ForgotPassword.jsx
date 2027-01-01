import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  forgotPassword,
  resendPasswordOtp,
  resetPassword,
  verifyOtp,
} from "../../../services/authServices";
import { RECOVERY_COOLDOWN_MS, validRecoveryPassword } from "../../../utils/adminRecovery.mjs";
import { toast } from "react-hot-toast";
import Button from "../../../components/UI/Button/Button";
import logo from "../../../assets/images/gx-logo.png";
import "../auth.css";

export const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [grant, setGrant] = useState(null);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState("");
  const busyRef = useRef(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(Date.now);
  const navigate = useNavigate();
  const isBusy = Boolean(busy);
  const seconds = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  useEffect(() => {
    if (!cooldownUntil) return;
    const ticker = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= cooldownUntil) clearInterval(ticker);
    }, 1000);
    return () => clearInterval(ticker);
  }, [cooldownUntil]);

  // Keep the reset grant, password and OTP only in component memory.
  const run = async (kind, operation) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(kind);
    try {
      await operation();
    } catch {
      /* Service already reports the backend error. */
    } finally {
      busyRef.current = false;
      setBusy("");
    }
  };
  const requestCode = async (resend = false) => {
    if (resend && Date.now() < cooldownUntil) return;
    await run(resend ? "resend" : "send", async () => {
      const normalizedEmail = email.trim().toLowerCase();
      await (resend ? resendPasswordOtp : forgotPassword)(normalizedEmail);
      setEmail(normalizedEmail);
      setOtp("");
      setGrant(null);
      setNow(Date.now());
      setCooldownUntil(Date.now() + RECOVERY_COOLDOWN_MS);
      setStep(2);
    });
  };
  const onSubmitEmail = (e) => {
    e.preventDefault();
    if (!email.trim() || Date.now() < cooldownUntil) return;
    requestCode();
  };
  const onSubmitOTP = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) return toast.error("Please enter a six-digit verification code.");
    run("verify", async () => {
      const response = await verifyOtp({ email, otp });
      setGrant(response.data);
      setOtp("");
      setStep(3);
    });
  };
  const onSubmitReset = (e) => {
    e.preventDefault();
    if (!grant) return;
    if (!validRecoveryPassword(newPassword))
      return toast.error(
        "Password must include at least 8 characters, uppercase, lowercase and a number.",
      );
    if (newPassword !== confirmPassword) return toast.error("Passwords do not match.");
    run("reset", async () => {
      await resetPassword({ ...grant, newPassword });
      setGrant(null);
      setNewPassword("");
      setConfirmPassword("");
      navigate("/login", { replace: true });
    });
  };
  const startOver = () => {
    if (busyRef.current) return;
    setOtp("");
    setNewPassword("");
    setConfirmPassword("");
    setGrant(null);
    setStep(1);
  };

  return (
    <div className="authScreen forgotPasswordScreen">
      <div className="authContent">
        <img src={logo} alt="GarunX" className="logoImg" />
        <div className="authCard">
          <h1 className="authTitle">
            {step === 1 && "Forgot Password?"}
            {step === 2 && "Verify OTP"}
            {step === 3 && "Set New Password"}
          </h1>

          {/* STEP 1: ENTER EMAIL */}
          {step === 1 && (
            <form onSubmit={onSubmitEmail}>
              <p className="authSubtitle">Enter email to receive OTP.</p>
              <div className="inputGroup">
                <input
                  id="recovery-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={isBusy}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder=" "
                />
                <label htmlFor="recovery-email">Email Address</label>
              </div>
              <Button
                type="submit"
                className="recoverySubmit"
                disabled={isBusy || seconds > 0}
                aria-busy={busy === "send"}
              >
                {busy === "send"
                  ? "Requesting code..."
                  : seconds
                    ? `Request code in ${seconds}s`
                    : "Send OTP"}
              </Button>
            </form>
          )}

          {/* STEP 2: VERIFY OTP */}
          {step === 2 && (
            <form onSubmit={onSubmitOTP}>
              <p className="authSubtitle">
                If an eligible admin account exists, a code will be sent to <b>{email}</b>. Enter
                the six-digit code below.
              </p>
              <div className="inputGroup">
                <input
                  id="recovery-otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  title="Enter exactly 6 digits"
                  disabled={isBusy}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                  maxLength={6}
                  placeholder=" "
                />
                <label htmlFor="recovery-otp">Enter OTP</label>
              </div>
              <Button
                type="submit"
                className="recoverySubmit"
                disabled={isBusy}
                aria-busy={busy === "verify"}
              >
                {busy === "verify" ? "Verifying OTP..." : "Verify OTP"}
              </Button>
            </form>
          )}

          {step === 2 && (
            <button
              type="button"
              className="backLink recoveryRestart"
              disabled={isBusy || seconds > 0}
              onClick={() => requestCode(true)}
            >
              {busy === "resend"
                ? "Requesting code..."
                : seconds
                  ? `Resend code in ${seconds}s`
                  : "Resend code"}
            </button>
          )}

          {/* STEP 3: NEW PASSWORD */}
          {step === 3 && (
            <form onSubmit={onSubmitReset}>
              <p className="authSubtitle">
                At least 8 characters, including uppercase, lowercase and a number.
              </p>
              <div className="inputGroup">
                <input
                  id="recovery-password"
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  disabled={isBusy}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder=" "
                  minLength={8}
                  pattern="(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9]).{8,}"
                  title="At least 8 characters, including uppercase, lowercase and a number"
                />
                <label htmlFor="recovery-password">New Password</label>
              </div>
              <div className="inputGroup">
                <input
                  id="recovery-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  disabled={isBusy}
                  value={confirmPassword}
                  placeholder=" "
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <label htmlFor="recovery-confirm-password">Confirm Password</label>
              </div>
              <Button
                type="submit"
                className="recoverySubmit"
                disabled={isBusy}
                aria-busy={busy === "reset"}
              >
                {busy === "reset" ? "Resetting password..." : "Reset Password"}
              </Button>
            </form>
          )}

          {step !== 1 && (
            <button
              type="button"
              className="backLink recoveryRestart"
              onClick={startOver}
              disabled={isBusy}
            >
              Start over / Request a new code
            </button>
          )}

          <Link to="/login" className="backLink">
            Return to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
