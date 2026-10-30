"use client";
import { useState } from "react";
import { useT, useLocale } from "../../i18n";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";

type Message = { _id: string; name: string; email: string; subject: string; message: string; isRead: boolean; createdAt: string; replies?: { text: string; at: string }[] };

export default function Messages() {
  const t = useT();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null);

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["adminMessages"],
    queryFn: async () => (await axiosInstance.get("/api/admin/messages", { params: { limit: 200 } })).data.messages as Message[],
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => (await axiosInstance.put("/api/admin/message/read", { id })).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["adminMessages"] });
      queryClient.invalidateQueries({ queryKey: ["adminCounts"] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const sendReply = useMutation({
    mutationFn: async (body: { id: string; reply: string }) => (await axiosInstance.put("/api/admin/message/reply", body)).data,
    onSuccess: (data) => {
      toast.success(data.message);
      setDraft(null);
      queryClient.invalidateQueries({ queryKey: ["adminMessages"] });
      queryClient.invalidateQueries({ queryKey: ["adminCounts"] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isLoading) return <p className="p-8 text-gray-500"> {t("Loading messages...")} </p>;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6"> {t("Contact Messages")} </h1>
      <div className="space-y-4">
        {messages.map(msg => (
          <div key={msg._id} className={`bg-white rounded-2xl border p-4 sm:p-6 [overflow-wrap:anywhere] ${msg.isRead ? "border-gray-200" : "border-orange-300 shadow-sm"}`}>
            <div className="flex flex-wrap justify-between gap-3 mb-2">
              <div className="min-w-0">
                <p className="font-bold text-gray-900">{msg.subject}</p>
                <p className="text-sm text-gray-500">
                  {msg.name} · <a href={`mailto:${msg.email}?subject=${encodeURIComponent(`Re: ${msg.subject}`)}`} className="text-orange-600 hover:underline">{msg.email}</a> · {new Date(msg.createdAt).toLocaleString(locale)}
                </p>
              </div>
              {!msg.isRead && (
                <button onClick={() => markRead.mutate(msg._id)} className="h-fit text-sm font-semibold text-orange-600 hover:underline"> {t("Mark as read")} </button>
              )}
            </div>
            <p className="text-gray-700 whitespace-pre-line">{msg.message}</p>
            {msg.replies?.map((r, i) => (
              <div key={i} className="mt-3 rounded-xl bg-stone-50 px-3 py-2 text-sm">
                <p className="text-xs font-semibold text-gray-500">{t("You replied")} · {new Date(r.at).toLocaleString(locale)}</p>
                <p className="text-gray-700 whitespace-pre-line mt-1">{r.text}</p>
              </div>
            ))}
            {draft?.id === msg._id ? (
              <form className="mt-3 space-y-2" onSubmit={e => { e.preventDefault(); sendReply.mutate({ id: msg._id, reply: draft.text }); }}>
                <textarea required autoFocus rows={4} maxLength={3000} aria-label={t("Your reply")} placeholder={t("Your reply")} value={draft.text} onChange={e => setDraft({ id: msg._id, text: e.target.value })} className="input-field" />
                <div className="flex gap-2">
                  <button type="submit" disabled={sendReply.isPending} className="btn-primary btn-sm">{sendReply.isPending ? t("Sending...") : t("Send reply")}</button>
                  <button type="button" onClick={() => setDraft(null)} className="btn-ghost btn-sm">{t("Cancel")}</button>
                </div>
              </form>
            ) : (
              <button onClick={() => setDraft({ id: msg._id, text: "" })} className="btn-secondary btn-sm mt-3">{t("Reply")}</button>
            )}
          </div>
        ))}
        {messages.length === 0 && <p className="text-gray-500"> {t("No messages yet.")} </p>}
      </div>
    </div>
  );
}
