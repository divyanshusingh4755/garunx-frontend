import React, { useState, useContext, useEffect } from "react";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import { useNavigate, Link } from "react-router-dom";
import { loginUser } from "../../../services/authServices";
import { AuthContext } from "../../../context/authContext";
import Button from "../../../components/UI/Button/Button";
import logo from "../../../assets/images/gx-logo.png";
import styles from "./login.module.css";

const Login = () => {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // --- Load Saved Credentials on Mount ---
  useEffect(() => {
    const savedUser = localStorage.getItem("rememberedUsername");
    const savedPass = localStorage.getItem("rememberedPassword");
    if (savedUser && savedPass) {
      setIdentifier(savedUser);
      setPassword(savedPass);
      setRememberMe(true);
    }
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    try {
      const data = await loginUser(identifier, password);
      if (data && data.success) {
        // Handle Remember Me logic
        if (rememberMe) {
          localStorage.setItem("rememberedUsername", identifier);
          localStorage.setItem("rememberedPassword", password);
        } else {
          localStorage.removeItem("rememberedUsername");
          localStorage.removeItem("rememberedPassword");
        }

        login(data);
        navigate("/dashboard");
      } else {
        alert(data.message || "Invalid Credentials");
      }
    } catch (error) {
      alert(error.response?.data?.message || "Server Error!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.loginPage}>
      {/* Left Section: Login Form */}
      <div className={styles.leftSection}>
        <div className={styles.formWrapper}>
          <img src={logo} alt="GarunX" className={styles.logoImg} />

          <div className={styles.loginCard}>
            <form className={styles.loginForm} onSubmit={handleLogin}>
              <div className={styles.gxInputGroup}>
                <input
                  type="email"
                  placeholder=" "
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
                <label>Username</label>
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
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </span>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className={`${styles.submitBtn} ${loading ? styles.loadingBtn : ""}`}
              >
                {loading ? "Verifying..." : "Login"}
              </Button>

              <div className={styles.formFooter}>
                <div className={styles.rememberMe}>
                  <input
                    type="checkbox"
                    id="remember"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <label htmlFor="remember">Remember me</label>
                </div>
                <Link to="/forgot-password" className={styles.forgot}>
                  Forgot Password?
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Right Section: Admin Dashboard Content */}
      <div className={styles.rightSection}>
        <div className={styles.contentBox}>
          <h2 className={styles.marketingTitle}>
            The Ultimate Admin Command Center.
          </h2>
          <p className={styles.marketingSub}>
            Take full control of your operations. Monitor real-time analytics,
            manage user permissions, and streamline your workflow with one
            powerful interface.
          </p>
          <button className={styles.getAccessBtn}>
            Join Garunx <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Login;
