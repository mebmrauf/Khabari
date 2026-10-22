"use client";

import { useContext, useState, useEffect } from "react";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { ShopContext } from "../../context/ShopContext";
import { getErrorMessage } from "../../utils/errors";
import { ShieldCheck } from "lucide-react";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { login, navigate, token } = useContext(ShopContext)!;
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (token) navigate.replace("/");
  }, [token, navigate]);

  const onSubmitHandler = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await axiosInstance.post("/api/user/admin", { email, password });
      if (response.data.success) {
        login(response.data.token);
        toast.success("Signed in");
        navigate.push("/");
      } else {
        toast.error(response.data.message);
      }
    } catch (error) {
      toast.error(getErrorMessage(error, "Login failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <span className="inline-flex w-12 h-12 bg-orange-600 rounded-2xl items-center justify-center text-white"><ShieldCheck className="w-6 h-6" aria-hidden /></span>
          <h1 className="text-2xl font-bold text-stone-900 mt-4">Khabari Admin</h1>
          <p className="text-gray-500 mt-1">Sign in to manage shops, orders and the catalogue.</p>
        </div>
        <form onSubmit={onSubmitHandler} className="panel p-6 space-y-4">
          <label className="block">
            <span className="field-label">Email address</span>
            <input onChange={(e) => setEmail(e.target.value)} value={email} className="input-field" type="email" autoComplete="username" required />
          </label>
          <label className="block">
            <span className="field-label">Password</span>
            <input onChange={(e) => setPassword(e.target.value)} value={password} className="input-field" type="password" autoComplete="current-password" required />
          </label>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
