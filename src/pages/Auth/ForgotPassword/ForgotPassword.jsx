import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { forgotPassword } from "../../../services/authServices";
import { toast } from "react-hot-toast";
import Button from "../../../components/UI/Button/Button";
import logo from "../../../assets/images/gx-logo.png";
import "../auth.css";

export const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [isSent, setIsSent] = useState(false);
  const navigate = useNavigate();

  const { mutate, isPending } = useMutation({
    mutationFn: forgotPassword,
    onMutate: (variables) => {
      console.log("⏳ Mutation starting with variables:", variables);
    },
    onSuccess: (data) => {
      console.log("🎉 Mutation Success! Data:", data);
      toast.success("OTP sent successfully!");
      setIsSent(true);
    },
    onError: (err) => {
      console.error("🔥 Mutation Error:", err);
      toast.error(err.message || "Failed to send reset request");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email) return toast.error("Please enter your email address");

    mutate(email);
  };

  return (
    <div className="authScreen">
      <div className="authContent">
        <img src={logo} alt="GarunX" className="logoImg" />
        <div className="authCard">
          <h1 className="authTitle">Forgot Password?</h1>

          {!isSent ? (
            <form onSubmit={handleSubmit}>
              <p className="authSubtitle">
                No worries! Enter your registered email address and we'll send
                you an OTP to reset your password.
              </p>
              <div className="inputGroup">
                <input
                  type="email"
                  placeholder=" "
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <label>Email Address</label>
              </div>
              <Button
                type="submit"
                style={{ width: "100%" }}
                disabled={isPending}
              >
                {isPending ? "Sending..." : "Send Reset OTP"}
              </Button>
            </form>
          ) : (
            <div className="successState">
              <p>
                An OTP has been sent to your email. Please check your inbox and
                spam folder.
              </p>
              <Button
                onClick={() => navigate("/login")}
                style={{ marginTop: "15px", width: "100%" }}
              >
                Back to Login
              </Button>
            </div>
          )}
          <Link to="/login" className="backLink">
            Return to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
