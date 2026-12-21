import React, { useState } from "react";
import Cookies from "js-cookie";
import { AuthContext } from "./authContext";

// export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [sessionKey, setSessionKey] = useState(0);
  const [token, setToken] = useState(Cookies.get("token") || null);
  const [refreshToken, setRefreshToken] = useState(Cookies.get("refreshToken") || null);
  const [role, setRole] = useState(Cookies.get("userRole") || null);

  const cookieOptions = {
    expires: 7,
    path: "/",
    secure: true,
    sameSite: "None",
  };

  // Login Function
  const login = (data) => {
    if (data?.accessToken && data?.refreshToken) {
      Cookies.set("token", data.accessToken, cookieOptions);
      Cookies.set("refreshToken", data.refreshToken, cookieOptions);
      Cookies.set("userRole", data.user?.role || "ADMIN", cookieOptions);

      setSessionKey(key => key + 1);
      setToken(data.accessToken);
      setRefreshToken(data.refreshToken);
      setRole(data.user?.role || "ADMIN");
    }
  };

  const updateTokens = (newToken, newRefreshToken) => {
    Cookies.set("token", newToken, cookieOptions);
    setToken(newToken);
    if (newRefreshToken) {
      Cookies.set("refreshToken", newRefreshToken, cookieOptions);
      setRefreshToken(newRefreshToken);
    }
  };

  const logout = () => {
    Cookies.remove("token", { path: "/" });
    Cookies.remove("refreshToken", { path: "/" });
    Cookies.remove("userRole", { path: "/" });
    setSessionKey(key => key + 1);
    setToken(null);
    setRefreshToken(null);
    setRole(null);
    window.location.href = "/login";
  };

  return (
    <AuthContext.Provider
      value={{ token, role, refreshToken, sessionKey, login, logout, updateTokens }}
    >
      {children}
    </AuthContext.Provider>
  );
};
