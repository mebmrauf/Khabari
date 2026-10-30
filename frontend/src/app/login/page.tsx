"use client";
import { useContext, useEffect, useRef, useState } from "react";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { toast } from "react-toastify";
import Link from "next/link";
import { getErrorMessage } from "../../utils/errors";
import { useT } from "../../i18n";
import { nextPath, returnHref } from "../../utils/next";
import PasswordInput from "../../components/ui/PasswordInput";
import Logo from "../../components/Logo";
import { latinDigits } from "../../utils/format";

export default function Login() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const { token, login, navigate } = useContext(ShopContext)!;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const t = useT();

  // Already logged in when arriving here: go back. (After submitting, handleSubmit decides where to go.)
  const submitted = useRef(false);
  useEffect(() => {
    if (token && !submitted.current) navigate.push(nextPath());
  }, [token, navigate]);

  // An invite link for someone new opens on sign-up
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "signup") queueMicrotask(() => setMode("signup"));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    submitted.current = true;
    setLoading(true);
    try {
      const endpoint = mode === "signup" ? "/api/user/register" : "/api/user/login";
      const payload = mode === "signup" ? { name, email, password, phone } : { email, password };
      const res = await axiosInstance.post(endpoint, payload);
      if (res.data.success) {
        login(res.data.token, res.data.user);
        if (mode === "signup") {
          // The code was just emailed: ask for it now, then carry on to where the user was going
          toast.success(res.data.message);
          navigate.push(returnHref("/verify-email", nextPath()));
        } else {
          toast.success(t("auth.welcome"));
          navigate.push(nextPath());
        }
      } else {
        toast.error(res.data.message || t("auth.failed"));
      }
    } catch (err) {
      toast.error(getErrorMessage(err, t("auth.failed")));
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next: "login" | "signup") => {
    setMode(next);
  };

  return (
    <div className="page !max-w-md flex flex-col justify-center min-h-[70vh]">
      <div className="text-center mb-6">
        <Logo className="inline-block w-12 h-12" />
        <h1 className="text-2xl font-bold text-stone-900 mt-4">{mode === "login" ? t("auth.loginTitle") : t("auth.signupTitle")}</h1>
        <p className="text-gray-500 mt-1">{mode === "login" ? t("auth.loginIntro") : t("auth.signupIntro")}</p>
      </div>

      <div className="panel overflow-hidden">
        <div className="grid grid-cols-2 border-b border-stone-200" role="group">
          {(["login", "signup"] as const).map(m => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => switchMode(m)}
              className={`py-3.5 font-semibold border-b-2 -mb-px transition-colors ${mode === m ? "text-orange-700 border-orange-600" : "text-gray-500 border-transparent hover:text-stone-800"}`}
            >
              {m === "login" ? t("auth.login") : t("auth.signup")}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-7 space-y-4">
          {mode === "signup" && (
            <>
              {/* Explicit for/id (like the password field) so every screen reader names these fields */}
              <div>
                <label htmlFor="signup-name" className="field-label">{t("auth.fullName")}</label>
                <input id="signup-name" value={name} onChange={e => setName(e.target.value)} required minLength={2} className="input-field" autoComplete="name" />
              </div>
              <div>
                <label htmlFor="signup-phone" className="field-label">{t("auth.phone")} <span className="font-normal text-gray-500">{t("auth.optional")}</span></label>
                <input id="signup-phone" type="tel" inputMode="tel" value={phone} onChange={e => setPhone(latinDigits(e.target.value))} className="input-field" placeholder="01XXXXXXXXX" autoComplete="tel" />
              </div>
            </>
          )}

          <label className="block">
            <span className="field-label">{t("auth.email")}</span>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="input-field" placeholder="you@example.com" autoComplete="email" />
          </label>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="field-label">{t("auth.password")}</label>
              {mode === "login" && <Link href="/forgot-password" className="text-sm font-semibold text-orange-700 hover:underline mb-1.5">{t("auth.forgot")}</Link>}
            </div>
            <PasswordInput
              key={mode}
              id="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={mode === "signup" ? 8 : undefined}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
            {mode === "signup" && <p className="field-hint">{t("auth.min8")}</p>}
          </div>

          <button type="submit" disabled={loading} className="btn-primary btn-lg btn-block">
            {loading ? (mode === "login" ? t("auth.loggingIn") : t("auth.creating")) : (mode === "login" ? t("auth.login") : t("auth.create"))}
          </button>

          <p className="text-center text-gray-500">
            {mode === "login" ? t("auth.newHere") : t("auth.haveAccount")}{" "}
            <button type="button" onClick={() => switchMode(mode === "login" ? "signup" : "login")} className="font-semibold text-orange-700 hover:underline">
              {mode === "login" ? t("auth.createAccount") : t("auth.login")}
            </button>
          </p>
        </form>
      </div>

      <p className="text-center text-sm text-gray-500 mt-5">
        {t("auth.agreeStart")} <Link href="/terms" className="text-orange-700 hover:underline">{t("auth.terms")}</Link> {t("auth.and")} <Link href="/privacy" className="text-orange-700 hover:underline">{t("auth.privacy")}</Link>.
      </p>
    </div>
  );
}
