import React, { useState, useContext } from "react";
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
                className={styles.submitBtn}
              >
                {loading ? "Logging in..." : "Log In"}
              </Button>

              <div className={styles.formFooter}>
                <div className={styles.rememberMe}>
                  <input type="checkbox" id="remember" />
                  <label htmlFor="remember">Remember me</label>
                </div>
                <Link to="/forgot-password" className={styles.forgot}>
                  Forgot Your Password?
                </Link>
              </div>
            </form>
          </div>

          <p className={styles.notCustomer}>
            Not a customer? <Link to="/signup">Try for Free</Link>
          </p>
        </div>
      </div>

      {/* Right Section: Content & Get Access (Salesforce Style) */}
      <div className={styles.rightSection}>
        <div className={styles.contentBox}>
          <h2 className={styles.marketingTitle}>Start your free trial.</h2>
          <p className={styles.marketingSub}>
            No software to install. No hardware to setup. Join the world's #1
            safety management platform.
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
