"use client";
import { useContext, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { KeyRound } from "lucide-react";

export default function ForgotPassword() {
  const { login, navigate } = useContext(ShopContext)!;
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const requestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await axiosInstance.post("/api/user/forgot-password", { email });
      toast.info(res.data.message);
      setStep("reset");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await axiosInstance.post("/api/user/reset-password", { email, code, newPassword });
      login(res.data.token, res.data.user);
      toast.success(res.data.message);
      navigate.push("/");
    } catch (err) {
      toast.error(getErrorMessage(err, "Couldn't reset your password"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page !max-w-md flex flex-col justify-center min-h-[70vh]">
      <div className="panel p-6 sm:p-8 space-y-5">
        <div className="text-center">
          <span className="inline-flex w-14 h-14 rounded-2xl bg-orange-50 text-orange-600 items-center justify-center mb-3"><KeyRound className="w-7 h-7" aria-hidden /></span>
          <h1 className="text-2xl font-bold text-stone-900">Reset your password</h1>
          <p className="text-gray-500 mt-1">
            {step === "email" ? "Enter your account email and we'll send you a code." : `Enter the code we sent to ${email} and choose a new password.`}
          </p>
        </div>

        {step === "email" ? (
          <form onSubmit={requestCode} className="space-y-4">
            <label className="block">
              <span className="field-label">Email address</span>
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className="input-field" autoComplete="email" />
            </label>
            <button type="submit" disabled={loading} className="btn-primary btn-lg btn-block">{loading ? "Sending..." : "Send me a code"}</button>
          </form>
        ) : (
          <form onSubmit={reset} className="space-y-4">
            <label htmlFor="reset-code" className="field-label">6-digit code</label>
            <input
              id="reset-code"
              required
              value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              className="input-field !text-xl text-center tracking-[0.4em] font-bold"
            />
            <label className="block">
              <span className="field-label">New password</span>
              <input type="password" required minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} className="input-field" autoComplete="new-password" />
              <span className="field-hint block">At least 8 characters.</span>
            </label>
            <button type="submit" disabled={loading || code.length !== 6} className="btn-primary btn-lg btn-block">{loading ? "Saving..." : "Set new password"}</button>
            <button type="button" onClick={() => setStep("email")} className="btn-ghost btn-block">Use a different email</button>
          </form>
        )}

        <p className="text-center text-gray-500">
          Remembered it? <Link href="/login" className="font-semibold text-orange-700 hover:underline">Log in</Link>
        </p>
      </div>
    </div>
  );
}
