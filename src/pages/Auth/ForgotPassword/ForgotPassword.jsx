import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { forgotPassword, resetPassword, verifyOtp } from "../../../services/authServices";
import { toast } from "react-hot-toast";
import Button from "../../../components/UI/Button/Button";
import logo from "../../../assets/images/gx-logo.png";
import "../auth.css";

export const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [userId, setUserId] = useState(null);
  const [step, setStep] = useState(1); // 1: Email, 2: OTP, 3: New Password
  const navigate = useNavigate();

  // Each stage only advances when the auth service confirms a valid response.
  const sendMutation = useMutation({
    mutationFn: forgotPassword,
    gcTime: 0,
    onSuccess: () => setStep(2),
  });

  const verifyMutation = useMutation({
    mutationFn: verifyOtp,
    gcTime: 0,
    onSuccess: (response) => {
      setUserId(response.data.userId);
      setOtp("");
      setStep(3);
    },
  });

  const resetMutation = useMutation({
    mutationFn: resetPassword,
    gcTime: 0,
    onSuccess: () => {
      setNewPassword("");
      navigate("/login", { replace: true });
    },
  });

  const isBusy = sendMutation.isPending || verifyMutation.isPending || resetMutation.isPending;

  const onSubmitEmail = (e) => {
    e.preventDefault();
    if (isBusy) return;
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return;
    setEmail(normalizedEmail);
    sendMutation.mutate(normalizedEmail);
  };

  const onSubmitOTP = (e) => {
    e.preventDefault();
    if (isBusy) return;
    if (!/^\d{6}$/.test(otp)) {
      toast.error("Please enter a six-digit verification code.");
      return;
    }
    verifyMutation.mutate({ email, otp });
  };

  const onSubmitReset = (e) => {
    e.preventDefault();
    if (isBusy || !userId) return;
    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      toast.error(
        "Password must include at least 8 characters, uppercase, lowercase and a number.",
      );
      return;
    }
    resetMutation.mutate({ userId, newPassword });
  };

  // Recover from an expired/invalid OTP or correct a mistyped email without
  // automatically sending another request or retaining previous credentials.
  const startOver = () => {
    if (isBusy) return;
    sendMutation.reset();
    verifyMutation.reset();
    resetMutation.reset();
    setOtp("");
    setNewPassword("");
    setUserId(null);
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
                disabled={isBusy}
                aria-busy={sendMutation.isPending}
              >
                {sendMutation.isPending ? "Sending OTP..." : "Send OTP"}
              </Button>
            </form>
          )}

          {/* STEP 2: VERIFY OTP */}
          {step === 2 && (
            <form onSubmit={onSubmitOTP}>
              <p className="authSubtitle">
                Enter the 6-digit verification code for <b>{email}</b>.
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
                aria-busy={verifyMutation.isPending}
              >
                {verifyMutation.isPending ? "Verifying OTP..." : "Verify OTP"}
              </Button>
            </form>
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
              <Button
                type="submit"
                className="recoverySubmit"
                disabled={isBusy}
                aria-busy={resetMutation.isPending}
              >
                {resetMutation.isPending ? "Resetting password..." : "Reset Password"}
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
