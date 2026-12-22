import axios from "axios";
import { browserLanguage } from "./language";

export const backendUrl =
  (process.env.NEXT_PUBLIC_BACKEND_URL ||
  (typeof window !== "undefined" ? window.location.origin : "http://localhost:5005")).replace(/\/+$/, "");

const axiosInstance = axios.create({
  baseURL: backendUrl,
  timeout: 60000,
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

// An expired or revoked login logs the user out everywhere (handled in ShopContext)
axiosInstance.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401 && typeof window !== "undefined" && localStorage.getItem("token")) {
      window.dispatchEvent(new Event("auth:expired"));
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
