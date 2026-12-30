import axios from "axios";
import { readSession, writeTokens, clearSession, sameFamily } from "../utils/authSession";

export const BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "https://garunx-backend.onrender.com/api";
const axiosInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});
let pending;
const publicAuth = (url) =>
  /\/auth\/(login|register|verify-otp|resend-otp|social|complete-profile|forgot-password|reset-password|refresh-token|logout)(?:[/?]|$)/.test(
    url || "",
  );
const changed = () => new Error("Authentication session changed. Please retry your request.");
axiosInstance.interceptors.request.use((config) => {
  const { token, refreshToken } = readSession();
  if (config._retry && !sameFamily(config._session, refreshToken)) throw changed();
  if (token && !publicAuth(config.url)) {
    config.headers.Authorization = `Bearer ${token}`;
    config._session = refreshToken;
  }
  return config;
});
async function refresh(sent, original) {
  const current = readSession();
  if (!sameFamily(original, current.refreshToken)) throw changed();
  if (current.token && current.token !== sent) return current.token;
  const old = current.refreshToken;
  if (!old) throw new Error("No refresh token available");
  try {
    const { data } = await axios.post(
      `${BASE_URL}/auth/refresh-token`,
      { refreshToken: old },
      { timeout: 15000 },
    );
    if (!data.success || !data.accessToken || !data.refreshToken)
      throw new Error("Invalid refresh response");
    if (readSession().refreshToken !== old) throw changed();
    writeTokens(data.accessToken, data.refreshToken);
    return data.accessToken;
  } catch (error) {
    if (error.response?.status === 409) {
      // Never resubmit the rotated token. Wait for the winning tab to publish it.
      for (let i = 0; i < 20; i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        const latest = readSession();
        if (!sameFamily(old, latest.refreshToken)) throw changed();
        if (latest.refreshToken !== old && latest.token) return latest.token;
      }
    }
    if ([401, 403].includes(error.response?.status) && readSession().refreshToken === old) {
      clearSession();
      window.location.assign("/login");
    }
    throw error;
  }
}
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    if (error.response?.status !== 401 || !request || request._retry || publicAuth(request.url))
      throw error;
    const sent = request.headers?.Authorization?.replace(/^Bearer /, "");
    const original = request._session;
    if (!original || !sameFamily(original, readSession().refreshToken)) throw error;
    request._retry = true;
    if (!pending || !sameFamily(pending.session, original)) {
      const run = () => refresh(sent, original);
      const entry = { session: original };
      entry.promise = (
        navigator.locks ? navigator.locks.request("garunx-refresh", run) : run()
      ).finally(() => {
        if (pending === entry) pending = undefined;
      });
      pending = entry;
    }
    const token = await pending.promise;
    if (!sameFamily(original, readSession().refreshToken)) throw changed();
    request.headers.Authorization = `Bearer ${token}`;
    return axiosInstance(request);
  },
);
export default axiosInstance;
