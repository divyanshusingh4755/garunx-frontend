import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import {
  forgotPassword,
  resetPassword,
  verifyOtp,
} from "../../../services/authServices";
import { Loader2 } from "lucide-react"; // Loader icon ke liye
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

  // STAGE 1: Send OTP
  const { mutate: handleForgot, isPending: isForgotPending } = useMutation({
    mutationFn: forgotPassword,
    onSuccess: () => {
      // Service file already toast.success dikha chuki hogi
      setStep(2);
    },
  });

  // STAGE 2: Verify OTP & Get UserId
  const { mutate: handleVerify, isPending: isVerifying } = useMutation({
    mutationFn: verifyOtp,
    onSuccess: (response) => {
      const fetchedId = response?.data?.userId || response?.userId;
      if (fetchedId) {
        setUserId(fetchedId);
        setStep(3);
      }
    },
  });

  // STAGE 3: Reset Password
  const { mutate: handleReset, isPending: isResetPending } = useMutation({
    mutationFn: resetPassword,
    onSuccess: () => {
      navigate("/login");
    },
  });

  const onSubmitEmail = (e) => {
    e.preventDefault();
    handleForgot(email);
  };

  const onSubmitOTP = (e) => {
    e.preventDefault();
    handleVerify({ email, otp });
  };

  const onSubmitReset = (e) => {
    e.preventDefault();
    handleReset({
      userId: userId,
      otp: otp,
      newPassword: newPassword,
    });
  };

  return (
    <div className="authScreen">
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
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder=" "
                />
                <label>Email Address</label>
              </div>
              <Button
                type="submit"
                style={{ width: "100%" }}
                disabled={isForgotPending}
              >
                {isForgotPending ? (
                  <Loader2 className="spin" size={18} />
                ) : (
                  "Send OTP"
                )}
              </Button>
            </form>
          )}

          {/* STEP 2: VERIFY OTP */}
          {step === 2 && (
            <form onSubmit={onSubmitOTP}>
              <p className="authSubtitle">
                Enter 6-digit OTP sent to <b>{email}</b>
              </p>
              <div className="inputGroup">
                <input
                  type="text"
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  maxLength={6}
                  placeholder=" "
                />
                <label>Enter OTP</label>
              </div>
              <Button
                type="submit"
                style={{ width: "100%" }}
                disabled={isVerifying}
              >
                {isVerifying ? (
                  <Loader2 className="spin" size={18} />
                ) : (
                  "Verify OTP"
                )}
              </Button>
            </form>
          )}

          {/* STEP 3: NEW PASSWORD */}
          {step === 3 && (
            <form onSubmit={onSubmitReset}>
              <p className="authSubtitle">Create a strong new password.</p>
              <div className="inputGroup">
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder=" "
                  minLength={6}
                />
                <label>New Password</label>
              </div>
              <Button
                type="submit"
                style={{ width: "100%" }}
                disabled={isResetPending}
              >
                {isResetPending ? (
                  <Loader2 className="spin" size={18} />
                ) : (
                  "Reset Password"
                )}
              </Button>
            </form>
          )}

          <Link to="/login" className="backLink">
            Return to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
