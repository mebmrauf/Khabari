"use client";
import { useContext, useEffect, useRef, useState } from "react";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { toast } from "react-toastify";
import Link from "next/link";
import { getErrorMessage } from "../../utils/errors";
import { Eye, EyeOff } from "lucide-react";


export default function Login() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const { token, login, navigate } = useContext(ShopContext)!;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  // Already logged in when arriving here: go home. (After submitting, handleSubmit decides where to go.)
  const submitted = useRef(false);
  useEffect(() => {
    if (token && !submitted.current) navigate.push("/");
  }, [token, navigate]);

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
        if (!res.data.user.emailVerified) {
          toast.info(mode === "signup" ? res.data.message : "Please verify your email to start ordering");
          navigate.push("/verify-email");
        } else {
          toast.success("Welcome back");
          navigate.push("/");
        }
      } else {
        toast.error(res.data.message || "Something went wrong");
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Error occurred"));
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next: "login" | "signup") => {
    setMode(next);
    setShowPw(false);
  };

  return (
    <div className="page !max-w-md flex flex-col justify-center min-h-[70vh]">
      <div className="text-center mb-6">
        <span className="inline-flex w-12 h-12 bg-orange-600 rounded-2xl items-center justify-center text-white text-xl font-black">K</span>
        <h1 className="text-2xl font-bold text-stone-900 mt-4">{mode === "login" ? "Log in to Khabari" : "Create your account"}</h1>
        <p className="text-gray-500 mt-1">{mode === "login" ? "Welcome back. Enter your email and password." : "It takes less than a minute."}</p>
      </div>

      <div className="panel overflow-hidden">
        <div className="grid grid-cols-2 border-b border-stone-200" role="tablist">
          {(["login", "signup"] as const).map(m => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={`py-3.5 font-semibold border-b-2 -mb-px transition-colors ${mode === m ? "text-orange-700 border-orange-600" : "text-gray-500 border-transparent hover:text-stone-800"}`}
            >
              {m === "login" ? "Log in" : "Sign up"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-7 space-y-4">
          {mode === "signup" && (
            <>
              <label className="block">
                <span className="field-label">Full name</span>
                <input value={name} onChange={e => setName(e.target.value)} required minLength={2} className="input-field" autoComplete="name" />
              </label>
              <label className="block">
                <span className="field-label">Mobile number <span className="font-normal text-gray-500">(optional)</span></span>
                <input type="tel" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} className="input-field" placeholder="01XXXXXXXXX" autoComplete="tel" />
              </label>
            </>
          )}

          <label className="block">
            <span className="field-label">Email address</span>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="input-field" placeholder="you@example.com" autoComplete="email" />
          </label>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="field-label">Password</label>
              {mode === "login" && <Link href="/forgot-password" className="text-sm font-semibold text-orange-700 hover:underline mb-1.5">Forgot password?</Link>}
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPw ? "text" : "password"}
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={mode === "signup" ? 8 : undefined}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className="input-field !pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 rounded-lg text-gray-500 hover:text-stone-800 hover:bg-stone-100"
                aria-label={showPw ? "Hide password" : "Show password"}
              >
                {showPw ? <EyeOff className="w-5 h-5" aria-hidden /> : <Eye className="w-5 h-5" aria-hidden />}
              </button>
            </div>
            {mode === "signup" && <p className="field-hint">At least 8 characters.</p>}
          </div>

          <button type="submit" disabled={loading} className="btn-primary btn-lg btn-block">
            {loading ? (mode === "login" ? "Logging in..." : "Creating account...") : (mode === "login" ? "Log in" : "Create account")}
          </button>

          <p className="text-center text-gray-500">
            {mode === "login" ? "New to Khabari? " : "Already have an account? "}
            <button type="button" onClick={() => switchMode(mode === "login" ? "signup" : "login")} className="font-semibold text-orange-700 hover:underline">
              {mode === "login" ? "Create an account" : "Log in"}
            </button>
          </p>
        </form>
      </div>

      <p className="text-center text-sm text-gray-500 mt-5">
        By continuing you agree to our <Link href="/terms" className="text-orange-700 hover:underline">Terms</Link> and <Link href="/privacy" className="text-orange-700 hover:underline">Privacy Policy</Link>.
      </p>
    </div>
  );
}
