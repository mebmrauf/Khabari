"use client";
import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { MailCheck } from "lucide-react";

export default function VerifyEmail() {
  const { user, token, authLoading, navigate, setUser } = useContext(ShopContext)!;
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(60);

  useEffect(() => {
    if (authLoading) return;
    if (!token) navigate.push("/login");
    else if (user?.emailVerified) navigate.push("/");
  }, [authLoading, token, user, navigate]);

  // A new code can be requested once a minute
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await axiosInstance.post("/api/user/verify-email", { code });
      setUser(res.data.user);
      toast.success("Email verified. You can now place orders.");
      navigate.push("/");
    } catch (err) {
      toast.error(getErrorMessage(err, "Verification failed"));
    } finally {
      setSubmitting(false);
    }
  };

  const resend = async () => {
    try {
      const res = await axiosInstance.post("/api/user/resend-verification");
      toast.success(res.data.message);
      setCooldown(60);
    } catch (err) {
      toast.error(getErrorMessage(err, "Couldn't send a new code"));
    }
  };

  if (authLoading || !user) return <div className="page page-narrow"><div className="skeleton h-72 rounded-2xl" /></div>;

  return (
    <div className="page !max-w-md flex flex-col justify-center min-h-[70vh]">
      <form onSubmit={verify} className="panel p-6 sm:p-8 space-y-5 text-center">
        <span className="inline-flex w-14 h-14 rounded-2xl bg-orange-50 text-orange-600 items-center justify-center"><MailCheck className="w-7 h-7" aria-hidden /></span>
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Check your email</h1>
          <p className="text-gray-500 mt-1">We sent a 6-digit code to <b className="text-stone-800">{user.email}</b>. It expires in 15 minutes.</p>
        </div>
        <label htmlFor="code" className="sr-only">Verification code</label>
        <input
          id="code"
          value={code}
          onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          className="input-field !text-2xl text-center tracking-[0.5em] font-bold !min-h-14"
          autoFocus
        />
        <button type="submit" disabled={submitting || code.length !== 6} className="btn-primary btn-lg btn-block">
          {submitting ? "Verifying..." : "Verify email"}
        </button>
        <p className="text-gray-500">
          Didn&apos;t get it? Check your spam folder, or{" "}
          <button type="button" onClick={resend} disabled={cooldown > 0} className="font-semibold text-orange-700 hover:underline disabled:text-gray-400 disabled:no-underline">
            {cooldown > 0 ? `send a new code in ${cooldown}s` : "send a new code"}
          </button>
        </p>
        <p className="text-sm text-gray-500">Wrong email? You can change it on your <a href="/profile" className="text-orange-700 hover:underline">profile page</a>.</p>
      </form>
    </div>
  );
}
