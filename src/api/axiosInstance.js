import axios from "axios";
import Cookies from "js-cookie";

export const BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://garunx-backend.onrender.com/api";

const axiosInstance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

// REQUEST Interceptor: Har request mein token add karne ke liye
axiosInstance.interceptors.request.use(
  (config) => {
    const token = Cookies.get("token") || localStorage.getItem("token") || localStorage.getItem("accessToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // 🔬 DEBUG LOG: See the exact URL, IDs, and Payload being sent
    console.log(`🌐 [API REQUEST]: ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
    if (config.data) console.log("📦 [PAYLOAD]:", config.data);

    return config;
  },
  (error) => Promise.reject(error),
);

// RESPONSE Interceptor: Token expire (401/403) hone par handle karne ke liye
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Backend expired token par 403 ya 401 bhej sakta hai
    const shouldRefresh =
      error.response?.status === 401 || error.response?.status === 403;

    if (shouldRefresh && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        console.log("🔄 Attempting to refresh token...");
        const refreshTokenFromCookie = Cookies.get("refreshToken");

        if (!refreshTokenFromCookie) {
          throw new Error("No refresh token available");
        }

        const res = await axios.post(
          `${BASE_URL}/auth/refresh-token`,
          {
            refreshToken: refreshTokenFromCookie,
          },
        );

        if (res.data.success || res.status === 200) {
          const { accessToken, refreshToken: newRefreshToken } = res.data;

          const cookieOptions = {
            expires: 7,
            path: "/",
            secure: true,
            sameSite: "None",
          };

          // 1. Naye tokens Cookies mein set karo
          Cookies.set("token", accessToken, cookieOptions);
          if (newRefreshToken) {
            Cookies.set("refreshToken", newRefreshToken, cookieOptions);
          }

          console.log("✅ Tokens refreshed successfully!");

          // 2. Default headers update karo aur original request retry karo
          axiosInstance.defaults.headers.common["Authorization"] =
            `Bearer ${accessToken}`;
          originalRequest.headers["Authorization"] = `Bearer ${accessToken}`;

          return axiosInstance(originalRequest);
        }
      } catch (refreshError) {
        console.error(
          "❌ Refresh Token failed, redirecting to login:",
          refreshError,
        );

        // Cleanup and Logout
        Cookies.remove("token", { path: "/" });
        Cookies.remove("refreshToken", { path: "/" });
        window.location.href = "/login";
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

export default axiosInstance;
