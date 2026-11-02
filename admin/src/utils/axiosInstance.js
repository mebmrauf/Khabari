import axios from "axios";
import { browserLanguage } from "./language";

export const backendUrl = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5005").replace(/\/+$/, "");

const axiosInstance = axios.create({
  baseURL: backendUrl,
  timeout: 20000,
});

axiosInstance.interceptors.request.use(
  config => {
    if (typeof window !== "undefined") {
      config.headers["Accept-Language"] = browserLanguage();
      const token = localStorage.getItem("token");
      if (token) config.headers.token = token;
    }
    return config;
  },
  error => Promise.reject(error)
);

// Expired or invalid admin sessions log out (handled in ShopContext)
axiosInstance.interceptors.response.use(
  response => response,
  error => {
    const status = error.response?.status;
    if ((status === 401 || status === 403) && typeof window !== "undefined" && localStorage.getItem("token")) {
      window.dispatchEvent(new Event("auth:expired"));
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
