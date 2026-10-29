"use client";
import { useState } from "react";
import { toast } from "react-toastify";
import { Copy, Share2, RefreshCw, UserPlus, LogOut, Pencil, ShieldCheck } from "lucide-react";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useT } from "../../i18n";
import { useDialog } from "../ui/DialogProvider";
import type { Mess, MessMember } from "./types";

export default function MembersTab({ mess, onChange }: { mess: Mess; onChange: () => void }) {
  const t = useT();
  const dialog = useDialog();
  const [newName, setNewName] = useState("");
  const isManager = mess.me.isManager;
  const active = mess.members.filter(m => m.active);
  const former = mess.members.filter(m => !m.active);

  const run = async (request: Promise<{ data: { message: string } }>, message?: string) => {
    try {
      const res = await request;
      toast.success(message || res.data.message);
      onChange();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(mess.inviteCode!);
      toast.success(t("mess.copied"));
    } catch {
      toast.info(mess.inviteCode);
    }
  };

  const shareCode = async () => {
    const text = t("mess.shareText", { name: mess.name, code: mess.inviteCode! });
    if (navigator.share) {
      try { await navigator.share({ text }); } catch { /* closed by the user */ }
    } else copyCode();
  };

  const newCode = async () => {
    if (await dialog.confirm({ title: t("mess.newCode"), message: t("mess.newCodeConfirm"), confirmLabel: t("mess.newCode") })) {
      run(axiosInstance.put("/api/mess", { newCode: true }));
    }
  };

  const rename = async () => {
    const name = await dialog.prompt({ title: t("mess.rename"), label: t("mess.name"), defaultValue: mess.name, required: true, confirmLabel: t("shop.save") });
    if (name?.trim()) run(axiosInstance.put("/api/mess", { name: name.trim() }), t("mess.renamed"));
  };

  const addMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(axiosInstance.post("/api/mess/members", { name: newName }))) setNewName("");
  };

  const update = (member: MessMember, body: Partial<Pick<MessMember, "isManager" | "active">>) =>
    run(axiosInstance.put(`/api/mess/members/${member._id}`, body));

  const remove = async (member: MessMember) => {
    if (await dialog.confirm({ title: t("mess.remove"), message: t("mess.removeConfirm", { name: member.name }), confirmLabel: t("mess.remove"), danger: true })) {
      update(member, { active: false });
    }
  };

  const leave = async () => {
    if (await dialog.confirm({ title: t("mess.leaveTitle"), message: t("mess.leaveConfirm", { name: mess.name }), confirmLabel: t("mess.leave"), danger: true })) {
      run(axiosInstance.post("/api/mess/leave"));
    }
  };

  return (
    <div className={`grid grid-cols-1 gap-6 items-start ${isManager ? "lg:grid-cols-2" : "max-w-2xl"}`}>
      {isManager && <div className="space-y-4">
        {mess.inviteCode && (
          <section className="panel p-5">
            <h2 className="text-lg font-bold text-stone-900">{t("mess.inviteTitle")}</h2>
            <p className="text-sm text-gray-500 mt-1">{t("mess.inviteHint")}</p>
            <p className="my-4 text-center font-mono text-3xl font-bold tracking-[0.3em] text-stone-900 bg-stone-50 rounded-xl py-3" aria-label={t("mess.code")}>{mess.inviteCode}</p>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={copyCode} className="btn-secondary btn-sm"><Copy className="w-4 h-4" aria-hidden />{t("mess.copy")}</button>
              <button onClick={shareCode} className="btn-secondary btn-sm"><Share2 className="w-4 h-4" aria-hidden />{t("mess.share")}</button>
              <button onClick={newCode} className="btn-ghost btn-sm"><RefreshCw className="w-4 h-4" aria-hidden />{t("mess.newCode")}</button>
            </div>
          </section>
        )}

        <form onSubmit={addMember} className="panel p-5 space-y-3">
          <h2 className="font-bold text-stone-900">{t("mess.addMember")}</h2>
          <p className="text-sm text-gray-500">{t("mess.addMemberHint")}</p>
          <div className="flex gap-2">
            <label className="flex-1">
              <span className="sr-only">{t("mess.memberName")}</span>
              <input required maxLength={60} value={newName} onChange={e => setNewName(e.target.value)} placeholder={t("mess.memberName")} aria-label={t("mess.memberName")} className="input-field" />
            </label>
            <button type="submit" className="btn-primary"><UserPlus className="w-5 h-5" aria-hidden /><span className="sr-only sm:not-sr-only">{t("mess.add")}</span></button>
          </div>
        </form>
      </div>}

      <div className="space-y-4">
        <ul className="panel divide-y divide-stone-100">
          {active.map(member => {
            const isMe = member._id === mess.me.memberId;
            return (
              <li key={member._id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-stone-900 truncate">{member.name}{isMe && <span className="text-gray-500 font-normal"> ({t("mess.you")})</span>}</p>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {member.isManager && <span className="badge bg-orange-50 text-orange-800"><ShieldCheck className="w-3.5 h-3.5" aria-hidden />{t("mess.manager")}</span>}
                      {!member.hasAccount && <span className="badge bg-stone-100 text-stone-600">{t("mess.noAccount")}</span>}
                    </div>
                  </div>
                </div>
                {isManager && !isMe && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {member.hasAccount && (
                      <button onClick={() => update(member, { isManager: !member.isManager })} className="btn-secondary btn-sm">
                        {member.isManager ? t("mess.removeManager") : t("mess.makeManager")}
                      </button>
                    )}
                    <button onClick={() => remove(member)} className="btn-ghost btn-sm text-red-700">{t("mess.remove")}</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {isManager && former.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-gray-500 mb-2 px-1">{t("mess.formerMembers")}</h2>
            <ul className="panel divide-y divide-stone-100">
              {former.map(member => (
                <li key={member._id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="text-stone-700 truncate">{member.name}</span>
                  <button onClick={() => update(member, { active: true })} className="btn-ghost btn-sm">{t("mess.restore")}</button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex flex-wrap gap-3">
          {isManager && <button onClick={rename} className="btn-secondary"><Pencil className="w-4 h-4" aria-hidden />{t("mess.rename")}</button>}
          <button onClick={leave} className="btn-ghost text-red-700"><LogOut className="w-4 h-4" aria-hidden />{t("mess.leave")}</button>
        </div>
      </div>
    </div>
  );
}
