import axios from "axios";
import Cookies from "js-cookie";

export const BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://garunx-backend.onrender.com/api";
const axiosInstance = axios.create({ baseURL: BASE_URL, withCredentials: true });
const currentToken = () => Cookies.get("token") || localStorage.getItem("token") || localStorage.getItem("accessToken");
let refreshPromise;
const options = { expires: 7, path: "/", secure: true, sameSite: "None" };
const publicAuth = url => /\/auth\/(login|register|verify-otp|resend-otp|social|complete-profile|forgot-password|reset-password|refresh-token)(?:[/?]|$)/.test(url || "");
axiosInstance.interceptors.request.use(config => {
  const token = currentToken();
  if (token && token !== "undefined" && token !== "null" && !publicAuth(config.url)) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
async function refresh(sent) {
  const latest = currentToken();
  if (latest && sent && latest !== sent) return latest;
  const old = Cookies.get("refreshToken");
  if (!old) throw new Error("No refresh token available");
  const { data } = await axios.post(`${BASE_URL}/auth/refresh-token`, { refreshToken: old }, { timeout: 15000 });
  if (!data.success || !data.accessToken || !data.refreshToken) throw new Error("Invalid refresh response");
  Cookies.set("token", data.accessToken, options);
  Cookies.set("refreshToken", data.refreshToken, options);
  return data.accessToken;
}
axiosInstance.interceptors.response.use(response => response, async error => {
  const request = error.config;
  if (error.response?.status !== 401 || !request || request._retry || publicAuth(request.url)) throw error;
  request._retry = true;
  const sent = request.headers?.Authorization?.replace(/^Bearer /, "");
  if (!refreshPromise) {
    const run = () => refresh(sent);
    refreshPromise = (typeof navigator !== "undefined" && navigator.locks ? navigator.locks.request("garunx-refresh", run) : run()).finally(() => { refreshPromise = undefined; });
  }
  let token;
  try { token = await refreshPromise; }
  catch (failure) {
    if ([401, 403].includes(failure.response?.status) || failure.message === "No refresh token available") {
      Cookies.remove("token", { path: "/" }); Cookies.remove("refreshToken", { path: "/" });
      localStorage.removeItem("token"); localStorage.removeItem("accessToken");
      window.location.href = "/login";
    }
    throw failure;
  }
  request.headers.Authorization = `Bearer ${token}`;
  return axiosInstance(request);
});
export default axiosInstance;
