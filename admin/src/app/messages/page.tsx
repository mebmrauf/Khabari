"use client";
import { useT, useLocale } from "../../i18n";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";

type Message = { _id: string; name: string; email: string; subject: string; message: string; isRead: boolean; createdAt: string };

export default function Messages() {
  const t = useT();
  const locale = useLocale();
  const queryClient = useQueryClient();

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["adminMessages"],
    queryFn: async () => (await axiosInstance.get("/api/admin/messages", { params: { limit: 200 } })).data.messages as Message[],
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => (await axiosInstance.put("/api/admin/message/read", { id })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["adminMessages"] }),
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
          </div>
        ))}
        {messages.length === 0 && <p className="text-gray-500"> {t("No messages yet.")} </p>}
      </div>
    </div>
  );
}
