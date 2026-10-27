"use client";
import { useT } from "../i18n";

import { createContext, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";

export const currency = "৳";

type ShopContextType = {
  token: string;
  ready: boolean;
  login: (token: string) => void;
  logout: () => void;
  currency: string;
  navigate: ReturnType<typeof useRouter>;
};

export const ShopContext = createContext<ShopContextType | null>(null);

export const ShopProvider = ({ children }: { children: React.ReactNode }) => {
  const t = useT();
  const [token, setToken] = useState("");
  const [ready, setReady] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const stored = localStorage.getItem("token");
    queueMicrotask(() => {
      if (stored) setToken(stored);
      setReady(true);
    });
  }, []);

  const login = useCallback((newToken: string) => {
    localStorage.setItem("token", newToken);
    setToken(newToken);
  }, []);

  const logout = useCallback(() => {
    setToken("");
    localStorage.removeItem("token");
    router.push("/login");
  }, [router]);

  useEffect(() => {
    const onExpired = () => {
      toast.info(t("Your admin session has expired, please log in again"));
      logout();
    };
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, [logout, t]);

  const value = { token, ready, login, logout, currency, navigate: router };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
};
