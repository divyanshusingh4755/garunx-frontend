import axios from "axios";
import { BASE_URL } from "../api/axiosInstance";
import React, { useEffect, useRef, useState } from "react";
import { AuthContext } from "./authContext";
import {
  readSession,
  writeTokens,
  clearSession,
  sameFamily,
  SESSION_EVENT,
  SESSION_SIGNAL,
} from "../utils/authSession";

export const AuthProvider = ({ children }) => {
  const [sessionKey, setSessionKey] = useState(0);
  const [session, setSession] = useState(readSession);
  const previous = useRef(session);
  useEffect(() => {
    const sync = () => {
      const next = readSession();
      const old = previous.current;
      if (
        old.token === next.token &&
        old.refreshToken === next.refreshToken &&
        old.role === next.role
      )
        return;
      if (!sameFamily(old.refreshToken, next.refreshToken) || old.role !== next.role)
        setSessionKey((key) => key + 1);
      previous.current = next;
      setSession(next);
    };
    const onStorage = (event) => {
      if (event.key === SESSION_SIGNAL || event.key === null) sync();
    };
    window.addEventListener(SESSION_EVENT, sync);
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", sync);
    sync();
    return () => {
      window.removeEventListener(SESSION_EVENT, sync);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", sync);
    };
  }, []);
  const login = (data) => {
    if (data?.accessToken && data?.refreshToken)
      writeTokens(data.accessToken, data.refreshToken, data.user?.role || "ADMIN");
  };
  const updateTokens = (token, refreshToken) => writeTokens(token, refreshToken);
  const logout = async () => {
    const original = readSession().refreshToken;
    const revoke = async () => {
      const current = readSession().refreshToken;
      if (original && !sameFamily(original, current)) return;
      if (!original && current) return;
      if (current) {
        try {
          await axios.post(
            `${BASE_URL}/auth/logout`,
            { refreshToken: current, allDevices: false },
            { timeout: 15000 },
          );
        } catch {
          // Preserve credentials so the user can retry server-side revocation.
          window.alert("Logout could not be completed. Please retry.");
          return;
        }
      }
      if (readSession().refreshToken !== current) return;
      clearSession();
      window.location.assign("/login");
    };
    return navigator.locks ? navigator.locks.request("garunx-refresh", revoke) : revoke();
  };
  return (
    <AuthContext.Provider value={{ ...session, sessionKey, login, logout, updateTokens }}>
      {children}
    </AuthContext.Provider>
  );
};
