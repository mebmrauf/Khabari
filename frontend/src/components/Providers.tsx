"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import ShopContextProvider from "../context/ShopContext";
import { LanguageProvider } from "../context/LanguageContext";
import { DialogProvider } from "./ui/DialogProvider";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 0,
          gcTime: 0,
          retry: 1,
        },
      },
    })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <DialogProvider>
          <ShopContextProvider>
            {children}
            {/* Messages stay up long enough to read, and pause on hover or focus */}
            <ToastContainer
              position="top-center"
              autoClose={4000}
              hideProgressBar
              newestOnTop
              limit={2}
              closeOnClick
              pauseOnHover
              pauseOnFocusLoss
              theme="light"
              toastStyle={{ borderRadius: "14px", fontSize: "0.9375rem", border: "1px solid #e7e5e4" }}
            />
          </ShopContextProvider>
        </DialogProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}
