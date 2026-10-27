"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastContainer, type ToastContainerProps } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { LanguageProvider, useLanguage } from "../context/LanguageContext";
import { useState } from "react";
import { ShopProvider } from "../context/ShopContext";
import { DialogProvider } from "./ui/DialogProvider";

export default function Providers({ children, initialLang }: { children: React.ReactNode; initialLang: "en" | "bn" }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 0,
            gcTime: 0,
            refetchOnWindowFocus: true,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider initialLang={initialLang}>
      <DialogProvider>
        <ShopProvider>
          {children}
          <LocalizedToasts position="top-center" autoClose={4000} hideProgressBar limit={3} />
        </ShopProvider>
      </DialogProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

function LocalizedToasts(props: ToastContainerProps) {
  const {lang} = useLanguage();
  return <ToastContainer {...props} aria-label={lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'} closeButton={({ closeToast }) => <button type="button" className="text-gray-500 px-1 self-start" aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'} onClick={closeToast}>×</button>} />;
}
