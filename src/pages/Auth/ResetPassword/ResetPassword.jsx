import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Button from "../../../components/UI/Button/Button";
import "../auth.css";

export const ResetPassword = () => {
  const [showPass, setShowPass] = useState(false);

  return (
    <div className="authScreen">
      <div className="authContent">
        <div className="authCard">
          <h1 className="authTitle">New Password</h1>
          <p className="authSubtitle">
            Set a strong password for your account.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              alert("Updated!");
            }}
          >
            <div className="inputGroup">
              <input
                type={showPass ? "text" : "password"}
                placeholder=" "
                required
              />
              <label>New Password</label>
            </div>
            <div className="inputGroup">
              <input
                type={showPass ? "text" : "password"}
                placeholder=" "
                required
              />
              <label>Confirm Password</label>
              <span className="eyeIcon" onClick={() => setShowPass(!showPass)}>
                {showPass ? <EyeOff size={20} /> : <Eye size={20} />}
              </span>
            </div>
            <Button type="submit" style={{ width: "100%" }}>
              Update Password
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};
