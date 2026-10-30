"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Bike } from "lucide-react";
import { ShopContext } from "../../../context/ShopContext";
import axiosInstance from "../../../utils/axiosInstance";
import { getErrorMessage } from "../../../utils/errors";
import { returnHref } from "../../../utils/next";
import { useT } from "../../../i18n";

// Where a shop's WhatsApp invite link lands: names the shop, then takes the person through
// sign-up and email verification and back here to join
export default function RiderInvite() {
  const { code } = useParams<{ code: string }>();
  const { token, user, role, authLoading, refreshUser, navigate } = useContext(ShopContext)!;
  const t = useT();
  const [store, setStore] = useState<{ storeName: string; area: string } | null>(null);
  const [gone, setGone] = useState(false);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    axiosInstance.get(`/api/rider/link/${encodeURIComponent(code)}`).then(res => setStore(res.data.store)).catch(() => setGone(true));
  }, [code]);

  const join = async () => {
    setJoining(true);
    try {
      const res = await axiosInstance.post("/api/rider/link/accept", { code });
      toast.success(res.data.message);
      await refreshUser();
      navigate.push("/delivery");
    } catch (err) {
      toast.error(getErrorMessage(err));
      setJoining(false);
    }
  };

  const action = () => {
    if (authLoading) return null;
    if (!token) {
      const login = returnHref("/login");
      return <>
        <Link href={`${login}&mode=signup`} className="btn-primary w-full">{t("riderJoin.signup")}</Link>
        <Link href={login} className="btn-secondary w-full">{t("riderJoin.login")}</Link>
      </>;
    }
    if (role !== "user") return <p className="text-sm text-gray-500">{t("riderJoin.taken")}</p>;
    if (!user?.emailVerified) return <Link href={returnHref("/verify-email")} className="btn-primary w-full">{t("riderJoin.verify")}</Link>;
    return <button onClick={join} disabled={joining} className="btn-primary w-full">{t("riderJoin.accept")}</button>;
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="panel p-6 text-center space-y-4">
        <span className="w-14 h-14 mx-auto rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center"><Bike className="w-7 h-7" aria-hidden /></span>
        {gone ? <>
          <h1 className="text-xl font-bold text-stone-900">{t("riderJoin.goneTitle")}</h1>
          <p className="text-gray-500">{t("riderJoin.goneText")}</p>
        </> : store && <>
          <h1 className="text-xl font-bold text-stone-900">{t("riderJoin.title", { shop: store.storeName })}</h1>
          {store.area && <p className="text-sm text-gray-500">{store.area}</p>}
          <p className="text-gray-500">{t("riderJoin.text")}</p>
          <div className="space-y-3">{action()}</div>
        </>}
      </div>
    </div>
  );
}
