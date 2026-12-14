import React, { useState, useContext, useEffect } from "react";
import { Eye, EyeOff, ArrowRight, UserPlus, Mail, Phone, Lock, X, User } from "lucide-react";
import { useNavigate, Link } from "react-router-dom";
import { loginUser, submitAdminApplication } from "../../../services/authServices";
import { AuthContext } from "../../../context/authContext";
import Button from "../../../components/UI/Button/Button";
import Modal from "../../../components/UI/Modal/Modal";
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

  // --- Registration Logic ---
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [regData, setRegData] = useState({
    fullName: "",
    email: "",
    phoneNumber: "",
    password: "",
  });
  const [registering, setRegistering] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    if (registering) return;
    setRegistering(true);

    try {
      const payload = {
        fullName: regData.fullName.trim(),
        email: regData.email.trim().toLowerCase(),
        phoneNumber: regData.phoneNumber.trim(),
        password: regData.password,
      };

      const response = await submitAdminApplication(payload);
      if (response?.success) {
        setIsRegisterModalOpen(false);

        setRegData({ fullName: "", email: "", phoneNumber: "", password: "" });
      }
    } catch (error) {
      console.error(
        "Admin application failed:",
        error.message
      );
    } finally {
      setRegistering(false);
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
          <button className={styles.getAccessBtn} onClick={() => setIsRegisterModalOpen(true)}>
            Join Garunx <ArrowRight size={18} />
          </button>
        </div>
      </div>

      <Modal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
        maxWidth="450px"
      >
        <div style={{ padding: "15px", position: "relative" }}>
          {/* Custom Close Button since we removed the Modal title prop */}
          <button
            onClick={() => setIsRegisterModalOpen(false)}
            style={{ position: "absolute", top: "-5px", right: "-5px", background: "#f4f7fe", border: "none", borderRadius: "50%", padding: "6px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b" }}
          >
            <X size={18} />
          </button>

          <div style={{ textAlign: "center", marginBottom: "15px" }}>
            <div style={{
              width: "50px", height: "50px", background: "#e0f2fe", borderRadius: "50%",
              display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 10px",
              color: "#1089cb"
            }}>
              <UserPlus size={24} />
            </div>
            <h3 style={{ margin: "0 0 4px 0", fontSize: "20px", color: "#1e293b", fontWeight: "700" }}>
              Join GarunX
            </h3>
            <p style={{
              color: "#64748b",
              fontSize: "13px",
              lineHeight: "1.4",
              margin: 0
            }}>
              Submit your application to join GarunX. Your account will be created after admin approval.
            </p>
          </div>

          <form onSubmit={handleRegister} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div className={styles.gxInputGroup} style={{ marginBottom: 0 }}>
              <User size={16} style={{ position: "absolute", left: "15px", top: "15px", color: "#94a3b8" }} />
              <input
                type="text"
                placeholder=" "
                required
                value={regData.fullName}
                onChange={(e) => setRegData({ ...regData, fullName: e.target.value })}
                style={{ paddingLeft: "42px", height: "45px" }}
              />
              <label style={{ left: "42px" }}>Full Name</label>
            </div>

            <div className={styles.gxInputGroup} style={{ marginBottom: 0 }}>
              <Mail size={16} style={{ position: "absolute", left: "15px", top: "15px", color: "#94a3b8" }} />
              <input
                type="email"
                placeholder=" "
                required
                value={regData.email}
                onChange={(e) => setRegData({ ...regData, email: e.target.value })}
                style={{ paddingLeft: "42px", height: "45px" }}
              />
              <label style={{ left: "42px" }}>Email Address</label>
            </div>

            <div className={styles.gxInputGroup} style={{ marginBottom: 0 }}>
              <Phone size={16} style={{ position: "absolute", left: "15px", top: "15px", color: "#94a3b8" }} />
              <input
                type="tel"
                placeholder=" "
                required
                value={regData.phoneNumber}
                onChange={(e) => setRegData({ ...regData, phoneNumber: e.target.value })}
                style={{ paddingLeft: "42px", height: "45px" }}
              />
              <label style={{ left: "42px" }}>Phone Number</label>
            </div>

            <div className={styles.gxInputGroup} style={{ marginBottom: 0 }}>
              <Lock size={16} style={{ position: "absolute", left: "15px", top: "15px", color: "#94a3b8" }} />
              <input
                type="password"
                placeholder=" "
                required
                value={regData.password}
                onChange={(e) => setRegData({ ...regData, password: e.target.value })}
                style={{ paddingLeft: "42px", height: "45px" }}
              />
              <label style={{ left: "42px" }}>Password</label>
            </div>

            <Button
              type="submit"
              disabled={registering}
              className={`${styles.submitBtn} ${registering ? styles.loadingBtn : ""}`}
              style={{ marginTop: "5px", padding: "12px", fontSize: "15px", borderRadius: "10px", background: "#1089cb", minHeight: "45px" }}
            >
              {registering ? "Submitting Application..." : "Submit Application"}
            </Button>
          </form>
        </div>
      </Modal>
    </div>
  );
};

export default Login;
