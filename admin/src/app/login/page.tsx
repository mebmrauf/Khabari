"use client";
import LanguageButton from "../../components/LanguageButton";
import { useT } from "../../i18n";

import { useContext, useState, useEffect } from "react";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { ShopContext } from "../../context/ShopContext";
import { getErrorMessage } from "../../utils/errors";
import PasswordInput from "../../components/ui/PasswordInput";
import { ShieldCheck } from "lucide-react";

export default function Login() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Shown once the server asks for it (two-step login turned on with ADMIN_TOTP_SECRET)
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState("");
  const { login, navigate, token } = useContext(ShopContext)!;
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (token) navigate.replace("/");
  }, [token, navigate]);

  const onSubmitHandler = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await axiosInstance.post("/api/user/admin", { email, password, ...(needsCode && { code }) });
      if (response.data.success) {
        login(response.data.token);
        toast.success(t("Signed in"));
        navigate.push("/");
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      if ((error as { response?: { data?: { needsCode?: boolean } } }).response?.data?.needsCode) setNeedsCode(true);
      toast.error(getErrorMessage(error, "Login failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex justify-end mb-4"><LanguageButton /></div>
        <div className="text-center mb-6">
          <span className="inline-flex w-12 h-12 bg-orange-600 rounded-2xl items-center justify-center text-white"><ShieldCheck className="w-6 h-6" aria-hidden /></span>
          <h1 className="text-2xl font-bold text-stone-900 mt-4"> {t("Khabari Admin")} </h1>
          <p className="text-gray-500 mt-1"> {t("Sign in to manage shops, orders and the catalogue.")} </p>
        </div>
        <form onSubmit={onSubmitHandler} className="panel p-6 space-y-4">
          <label className="block">
            <span className="field-label"> {t("Email address")} </span>
            <input onChange={(e) => setEmail(e.target.value)} value={email} className="input-field" type="email" autoComplete="username" required />
          </label>
          <label className="block">
            <span className="field-label"> {t("Password")} </span>
            <PasswordInput onChange={(e) => setPassword(e.target.value)} value={password} autoComplete="current-password" required />
          </label>
          {needsCode && (
            <label className="block">
              <span className="field-label"> {t("Authenticator code")} </span>
              <input onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} value={code} className="input-field tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" autoFocus required pattern="\d{6}" />
            </label>
          )}
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? t("Signing in...") : t("Sign in")}
          </button>
        </form>
      </div>
    </div>
  );
}
