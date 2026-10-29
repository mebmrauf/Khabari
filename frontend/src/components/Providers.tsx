"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import ShopContextProvider from "../context/ShopContext";
import { LanguageProvider, useLanguage } from "../context/LanguageContext";
import { DialogProvider } from "./ui/DialogProvider";
import { ToastContainer, type ToastContainerProps } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

export default function Providers({ children, initialLang }: { children: React.ReactNode; initialLang: "en" | "bn" }) {
  // Offline fallback page and home-screen install (see public/sw.js)
  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);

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
      <LanguageProvider initialLang={initialLang}>
        <DialogProvider>
          <ShopContextProvider>
            {children}
            {/* Messages stay up long enough to read, and pause on hover or focus */}
            <LocalizedToasts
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

function LocalizedToasts(props: ToastContainerProps) {
  const {lang} = useLanguage();
  return <ToastContainer {...props} aria-label={lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'} closeButton={({ closeToast }) => <button type="button" className="text-gray-500 px-1 self-start" aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'} onClick={closeToast}>×</button>} />;
}
