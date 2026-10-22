"use client";
import Link from "next/link";
import { useContext } from "react";
import { usePathname } from "next/navigation";
import { ShopContext } from "../context/ShopContext";
import { MailWarning } from "lucide-react";

export default function VerifyEmailBanner() {
  const { user } = useContext(ShopContext)!;
  const pathname = usePathname();
  if (!user || user.emailVerified || pathname === "/verify-email") return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900">
      <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-sm">
        <span className="inline-flex items-center gap-2"><MailWarning className="w-4 h-4 flex-shrink-0" aria-hidden />Verify <b>{user.email}</b> to place orders.</span>
        <Link href="/verify-email" className="font-semibold underline underline-offset-2">Enter code</Link>
      </div>
    </div>
  );
}
