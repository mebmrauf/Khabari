"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { useState } from "react";
import { ShopProvider } from "../context/ShopContext";
import { DialogProvider } from "./ui/DialogProvider";

export default function Providers({ children }: { children: React.ReactNode }) {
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
      <DialogProvider>
        <ShopProvider>
          {children}
          <ToastContainer position="top-center" autoClose={4000} hideProgressBar limit={3} />
        </ShopProvider>
      </DialogProvider>
    </QueryClientProvider>
  );
}
