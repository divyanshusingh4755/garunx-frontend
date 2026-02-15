import React, { useState, useContext } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { loginUser } from "../../../services/authServices";
import { AuthContext } from "../../../context/authContext";
import Button from "../../../components/UI/Button/Button";
import logo from "../../../assets/images/gx-logo.png";
import styles from "./login.module.css";
import { Link } from "react-router-dom";

const Login = () => {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await loginUser(identifier, password);
      if (data && data.success) {
        login(data);
        navigate("/dashboard");
      } else {
        alert(data.message || "Invalid Credentials");
      }
    } catch (error) {
      console.error("Login Error:", error);
      alert(error.response?.data?.message || "Server Error!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.loginScreen}>
      <div className={styles.loginContent}>
        <img src={logo} alt="GarunX" className={styles.logoImg} />
        <div className={styles.loginCard}>
          <h1 className={styles.title}>Sign in</h1>
          <form className={styles.loginForm} onSubmit={handleLogin}>
            <div className={styles.gxInputGroup}>
              <input
                type="email"
                placeholder=" "
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
              <label>Email Address</label>
            </div>

            <div className={styles.gxInputGroup}>
              <input
                type={showPassword ? "text" : "password"}
                placeholder=" "
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <label>Password</label>
              <span
                className={styles.gxEyeIcon}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </span>
            </div>

            <div className={styles.actions}>
              <Link to="/forgot-password" className={styles.forgot}>
                Forgot password?
              </Link>

              <Button type="submit" disabled={loading}>
                {loading ? "Signing in..." : "Sign In"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
