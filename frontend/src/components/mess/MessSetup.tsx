"use client";
import { useState } from "react";
import { toast } from "react-toastify";
import { UtensilsCrossed, Scale, Receipt, Plus, LogIn } from "lucide-react";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useT } from "../../i18n";
import PageHeader from "../ui/PageHeader";

// Shown when the user is not in a mess: explains how it works, then start one or join with a code
export default function MessSetup({ onDone }: { onDone: () => void }) {
  const t = useT();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);

  const submit = async (e: React.FormEvent, action: "create" | "join") => {
    e.preventDefault();
    setBusy(action);
    try {
      const res = action === "create"
        ? await axiosInstance.post("/api/mess", { name })
        : await axiosInstance.post("/api/mess/join", { code });
      toast.success(action === "create" ? t("mess.created") : res.data.message);
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const steps = [
    { icon: UtensilsCrossed, text: t("mess.how1") },
    { icon: Scale, text: t("mess.how2") },
    { icon: Receipt, text: t("mess.how3") },
  ];

  return (
    <div className="page page-narrow">
      <PageHeader eyebrow={t("mess.eyebrow")} title={t("mess.title")} description={t("mess.intro")} />

      <ul className="panel p-5 space-y-4 mb-6">
        {steps.map(({ icon: Icon, text }) => (
          <li key={text} className="flex gap-3">
            <span className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0"><Icon className="w-5 h-5" aria-hidden /></span>
            <span className="text-stone-700 pt-2">{text}</span>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <form onSubmit={e => submit(e, "create")} className="panel p-5 flex flex-col gap-3">
          <h2 className="text-lg font-bold text-stone-900">{t("mess.start")}</h2>
          <p className="text-sm text-gray-500">{t("mess.startHint")}</p>
          <label className="block mt-auto">
            <span className="field-label">{t("mess.name")}</span>
            <input required maxLength={60} value={name} onChange={e => setName(e.target.value)} placeholder={t("mess.namePlaceholder")} className="input-field" />
          </label>
          <button type="submit" disabled={busy !== null} className="btn-primary btn-block"><Plus className="w-5 h-5" aria-hidden />{t("mess.create")}</button>
        </form>

        <form onSubmit={e => submit(e, "join")} className="panel p-5 flex flex-col gap-3">
          <h2 className="text-lg font-bold text-stone-900">{t("mess.join")}</h2>
          <p className="text-sm text-gray-500">{t("mess.joinHint")}</p>
          <label className="block mt-auto">
            <span className="field-label">{t("mess.code")}</span>
            <input
              required
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
              placeholder="ABC234"
              autoCapitalize="characters"
              autoComplete="off"
              className="input-field font-mono tracking-[0.3em] uppercase"
            />
          </label>
          <button type="submit" disabled={busy !== null || code.length !== 6} className="btn-secondary btn-block"><LogIn className="w-5 h-5" aria-hidden />{t("mess.joinButton")}</button>
        </form>
      </div>
    </div>
  );
}
