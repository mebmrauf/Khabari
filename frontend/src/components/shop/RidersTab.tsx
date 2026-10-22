"use client";
import { useState } from "react";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useT } from "../../i18n";
import { useDialog } from "../ui/DialogProvider";
import type { MyShop } from "./types";

export default function RidersTab({ store, onChange }: { store: MyShop; onChange: () => void }) {
  const t = useT();
  const dialog = useDialog();
  const [email, setEmail] = useState("");

  const call = async (method: "post" | "delete", path: string, data: object) => {
    try {
      const res = method === "post" ? await axiosInstance.post(path, data) : await axiosInstance.delete(path, { data });
      toast.success(res.data.message);
      onChange();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    }
  };

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await call("post", "/api/shopkeeper/riders/invite", { email })) setEmail("");
  };

  return (
    <div className="space-y-6">
      <form onSubmit={invite} className="panel p-5 space-y-3">
        <h3 className="font-bold text-gray-900">{t("shop.inviteRider")}</h3>
        <p className="text-sm text-gray-500">{t("shop.ridersHint")}</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder={t("shop.riderEmail")} className="input-field" />
          <button type="submit" className="btn-primary">{t("shop.invite")}</button>
        </div>
      </form>

      <div className="panel p-5">
        <h3 className="font-bold text-gray-900 mb-3">{t("shop.tab.riders")}</h3>
        {store.riders.length === 0 ? <p className="text-sm text-gray-500">{t("shop.noRiders")}</p> : (
          <ul className="divide-y divide-gray-100">
            {store.riders.map(r => (
              <li key={r._id} className="py-3 flex items-center justify-between gap-3">
                <span className="text-sm"><b>{r.name}</b> · {r.email}{r.phone ? ` · ${r.phone}` : ""}</span>
                <button onClick={async () => { if (await dialog.confirm({ title: `${t("shop.remove")} ${r.name}?`, confirmLabel: t("shop.remove"), danger: true })) call("delete", "/api/shopkeeper/riders", { riderId: r._id }); }} className="btn-ghost btn-sm text-red-700">{t("shop.remove")}</button>
              </li>
            ))}
          </ul>
        )}
        {store.riderInvites.length > 0 && (
          <>
            <h4 className="text-sm font-semibold text-gray-500 mt-5 mb-2">{t("shop.pendingInvites")}</h4>
            <ul className="divide-y divide-gray-100">
              {store.riderInvites.map(inv => (
                <li key={inv.user._id} className="py-2 flex items-center justify-between gap-3 text-sm">
                  <span>{inv.user.name} · {inv.user.email}</span>
                  <button onClick={() => call("delete", "/api/shopkeeper/riders/invite", { riderId: inv.user._id })} className="btn-ghost btn-sm">{t("shop.cancel")}</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
