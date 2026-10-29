"use client";
import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { MailCheck } from "lucide-react";
import { useT } from "../../i18n";
import { nextPath, returnHref } from "../../utils/next";
import { latinDigits } from "../../utils/format";

export default function VerifyEmail() {
  const { user, token, authLoading, navigate, setUser } = useContext(ShopContext)!;
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  const t = useT();

  useEffect(() => {
    if (authLoading) return;
    if (!token) navigate.push(returnHref("/login"));
    else if (user?.emailVerified) navigate.push(nextPath());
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
      toast.success(t("verify.done"));
      navigate.push(nextPath());
    } catch (err) {
      toast.error(getErrorMessage(err, t("verify.failed")));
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
      toast.error(getErrorMessage(err, t("verify.resendFailed")));
    }
  };

  if (authLoading || !user) return <div className="page page-narrow"><div className="skeleton h-72 rounded-2xl" /></div>;

  return (
    <div className="page !max-w-md flex flex-col justify-center min-h-[70vh]">
      <form onSubmit={verify} className="panel p-6 sm:p-8 space-y-5 text-center">
        <span className="inline-flex w-14 h-14 rounded-2xl bg-orange-50 text-orange-600 items-center justify-center"><MailCheck className="w-7 h-7" aria-hidden /></span>
        <div>
          <h1 className="text-2xl font-bold text-stone-900">{t("verify.title")}</h1>
          <p className="text-gray-500 mt-1">{t("verify.sent", { email: user.email })}</p>
        </div>
        <label htmlFor="code" className="sr-only">{t("verify.code")}</label>
        <input
          id="code"
          value={code}
          onChange={e => setCode(latinDigits(e.target.value).replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          className="input-field !text-2xl text-center tracking-[0.5em] font-bold !min-h-14"
          autoFocus
        />
        <button type="submit" disabled={submitting || code.length !== 6} className="btn-primary btn-lg btn-block">
          {submitting ? t("verify.verifying") : t("verify.verify")}
        </button>
        <p className="text-gray-500">
          {t("verify.noCode")}{" "}
          <button type="button" onClick={resend} disabled={cooldown > 0} className="font-semibold text-orange-700 hover:underline disabled:text-gray-400 disabled:no-underline">
            {cooldown > 0 ? t("verify.resendIn", { s: cooldown }) : t("verify.resend")}
          </button>
        </p>
        <p className="text-sm text-gray-500">{t("verify.wrongEmail")} <a href="/profile" className="text-orange-700 hover:underline">{t("verify.profile")}</a>.</p>
      </form>
    </div>
  );
}
