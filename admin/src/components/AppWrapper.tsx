"use client";

import { useContext, useEffect } from "react";
import { ShopContext } from "../context/ShopContext";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import { usePathname, useRouter } from "next/navigation";

export default function AppWrapper({ children }: { children: React.ReactNode }) {
  const { token, ready } = useContext(ShopContext)!;
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (ready && !token && pathname !== "/login") {
      router.replace("/login");
    }
  }, [ready, token, pathname, router]);

  if (!ready) return null;

  if (!token || pathname === "/login") {
    return <main className="w-full min-h-screen">{children}</main>;
  }

  return (
    <div className="w-full min-h-screen flex flex-col">
      <Navbar />
      <div className="flex flex-1 w-full relative">
        <Sidebar />
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
