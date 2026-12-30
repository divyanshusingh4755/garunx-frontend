import React, { useState, useContext, useEffect } from "react";
import { Eye, EyeOff, ArrowRight, UserPlus, Mail, Phone, Lock, X, User } from "lucide-react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "react-hot-toast";
import { loginUser, submitAdminApplication } from "../../../services/authServices";
import { AuthContext } from "../../../context/authContext";
import Button from "../../../components/UI/Button/Button";
import Modal from "../../../components/UI/Modal/Modal";
import logo from "../../../assets/images/gx-logo.png";
import styles from "./login.module.css";

const getRememberedIdentifier = () => {
  try {
    return localStorage.getItem("rememberedUsername") || "";
  } catch {
    return "";
  }
};

const Login = () => {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [identifier, setIdentifier] = useState(getRememberedIdentifier);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => Boolean(getRememberedIdentifier()));

  // Migrate older installs: never read or retain a saved plaintext password.
  useEffect(() => {
    try {
      localStorage.removeItem("rememberedPassword");
    } catch {
      // Storage may be unavailable; login must still work.
    }
  }, []);

  const handleRememberChange = (e) => {
    const checked = e.target.checked;
    setRememberMe(checked);
    if (!checked) {
      try {
        localStorage.removeItem("rememberedUsername");
      } catch {
        // Login does not depend on local storage.
      }
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;

    const normalizedIdentifier = identifier.trim();
    if (!normalizedIdentifier) {
      toast.error("Enter your email or phone number.");
      return;
    }

    setLoading(true);
    try {
      // The service validates the API response and reports failures via toast.
      const data = await loginUser(normalizedIdentifier, password);

      try {
        if (rememberMe) {
          localStorage.setItem("rememberedUsername", normalizedIdentifier);
        } else {
          localStorage.removeItem("rememberedUsername");
        }
      } catch {
        // Remembering the identifier is optional.
      }

      login(data);
      navigate("/admin", { replace: true });
    } catch {
      // The service already displays the backend error; avoid a second alert.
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

    const fullName = regData.fullName.trim();
    const email = regData.email.trim().toLowerCase();
    const phoneNumber = regData.phoneNumber.trim();
    const applicationPassword = regData.password;

    if (fullName.length < 2 || fullName.length > 100) {
      toast.error("Full name must be between 2 and 100 characters.");
      return;
    }
    if (phoneNumber && !/^(?:\+?91|0)?[6-9]\d{9}$/.test(phoneNumber)) {
      toast.error("Enter a valid Indian mobile number.");
      return;
    }
    if (
      applicationPassword.length < 8 ||
      !/[A-Z]/.test(applicationPassword) ||
      !/[a-z]/.test(applicationPassword) ||
      !/[0-9]/.test(applicationPassword)
    ) {
      toast.error(
        "Password must have at least 8 characters, including uppercase, lowercase and a number.",
      );
      return;
    }

    setRegistering(true);
    try {
      await submitAdminApplication({
        fullName,
        email,
        ...(phoneNumber ? { phoneNumber } : {}),
        password: applicationPassword,
      });
      setIsRegisterModalOpen(false);
      setRegData({ fullName: "", email: "", phoneNumber: "", password: "" });
    } catch {
      // Keep the form open. The service displays the backend error.
    } finally {
      setRegistering(false);
    }
  };

  const closeRegisterModal = () => {
    if (registering) return;
    setIsRegisterModalOpen(false);
    setRegData((current) => ({ ...current, password: "" }));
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
                  id="login-identifier"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder=" "
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
                <label htmlFor="login-identifier">Email or phone number</label>
              </div>

              <div className={styles.gxInputGroup}>
                <input
                  id="login-password"
                  name="password"
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  placeholder=" "
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <label htmlFor="login-password">Password</label>
                <button
                  type="button"
                  className={styles.gxEyeIcon}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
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
                    onChange={handleRememberChange}
                  />
                  <label htmlFor="remember" title="Save your email or phone number only">
                    Remember me
                  </label>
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
          <h2 className={styles.marketingTitle}>The Ultimate Admin Command Center.</h2>
          <p className={styles.marketingSub}>
            Take full control of your operations. Monitor real-time analytics, manage user
            permissions, and streamline your workflow with one powerful interface.
          </p>
          <button className={styles.getAccessBtn} onClick={() => setIsRegisterModalOpen(true)}>
            Join Garunx <ArrowRight size={18} />
          </button>
        </div>
      </div>

      <Modal isOpen={isRegisterModalOpen} onClose={closeRegisterModal} maxWidth="450px">
        <div style={{ padding: "15px", position: "relative" }}>
          {/* Custom Close Button since we removed the Modal title prop */}
          <button
            type="button"
            aria-label="Close application"
            disabled={registering}
            onClick={closeRegisterModal}
            style={{
              position: "absolute",
              top: "-5px",
              right: "-5px",
              background: "#f4f7fe",
              border: "none",
              borderRadius: "50%",
              padding: "6px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#64748b",
            }}
          >
            <X size={18} />
          </button>

          <div style={{ textAlign: "center", marginBottom: "15px" }}>
            <div
              style={{
                width: "50px",
                height: "50px",
                background: "#e0f2fe",
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 10px",
                color: "#1089cb",
              }}
            >
              <UserPlus size={24} />
            </div>
            <h3
              style={{ margin: "0 0 4px 0", fontSize: "20px", color: "#1e293b", fontWeight: "700" }}
            >
              Join GarunX
            </h3>
            <p
              style={{
                color: "#64748b",
                fontSize: "13px",
                lineHeight: "1.4",
                margin: 0,
              }}
            >
              Submit your application to join GarunX. Your account will be created after admin
              approval.
            </p>
          </div>

          <form
            onSubmit={handleRegister}
            style={{ display: "flex", flexDirection: "column", gap: "12px" }}
          >
            <div className={styles.gxInputGroup} style={{ marginBottom: 0 }}>
              <User
                size={16}
                style={{ position: "absolute", left: "15px", top: "15px", color: "#94a3b8" }}
              />
              <input
                id="application-name"
                name="fullName"
                autoComplete="name"
                type="text"
                placeholder=" "
                required
                minLength={2}
                maxLength={100}
                value={regData.fullName}
                onChange={(e) => setRegData({ ...regData, fullName: e.target.value })}
                style={{ paddingLeft: "42px", paddingRight: "12px", height: "45px" }}
              />
              <label htmlFor="application-name" style={{ left: "36px" }}>
                Full Name
              </label>
            </div>

            <div className={styles.gxInputGroup} style={{ marginBottom: 0 }}>
              <Mail
                size={16}
                style={{ position: "absolute", left: "15px", top: "15px", color: "#94a3b8" }}
              />
              <input
                id="application-email"
                name="email"
                autoComplete="email"
                type="email"
                placeholder=" "
                required
                value={regData.email}
                onChange={(e) => setRegData({ ...regData, email: e.target.value })}
                style={{ paddingLeft: "42px", paddingRight: "12px", height: "45px" }}
              />
              <label htmlFor="application-email" style={{ left: "36px" }}>
                Email Address
              </label>
            </div>

            <div className={styles.gxInputGroup} style={{ marginBottom: 0 }}>
              <Phone
                size={16}
                style={{ position: "absolute", left: "15px", top: "15px", color: "#94a3b8" }}
              />
              <input
                id="application-phone"
                name="phoneNumber"
                autoComplete="tel"
                type="tel"
                placeholder=" "
                value={regData.phoneNumber}
                onChange={(e) => setRegData({ ...regData, phoneNumber: e.target.value })}
                style={{ paddingLeft: "42px", paddingRight: "12px", height: "45px" }}
              />
              <label htmlFor="application-phone" style={{ left: "36px" }}>
                Phone Number (optional)
              </label>
            </div>

            <div className={styles.gxInputGroup} style={{ marginBottom: 0 }}>
              <Lock
                size={16}
                style={{ position: "absolute", left: "15px", top: "15px", color: "#94a3b8" }}
              />
              <input
                id="application-password"
                name="password"
                autoComplete="new-password"
                type="password"
                placeholder=" "
                required
                minLength={8}
                title="At least 8 characters, including uppercase, lowercase and a number"
                value={regData.password}
                onChange={(e) => setRegData({ ...regData, password: e.target.value })}
                style={{ paddingLeft: "42px", paddingRight: "12px", height: "45px" }}
              />
              <label htmlFor="application-password" style={{ left: "36px" }}>
                Password
              </label>
            </div>

            <Button
              type="submit"
              disabled={registering}
              className={`${styles.submitBtn} ${registering ? styles.loadingBtn : ""}`}
              style={{
                marginTop: "5px",
                marginBottom: 0,
                padding: "12px",
                fontSize: "15px",
                borderRadius: "10px",
                background: "#1089cb",
                minHeight: "45px",
              }}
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
