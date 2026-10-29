"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useT, useLocale } from "../../i18n";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";

type Entry = { _id: string; action: string; target: string; details: string; ip: string; createdAt: string };

// Read-only record of admin changes (refunds, status overrides, shop decisions, catalogue edits)
export default function Activity() {
  const t = useT();
  const locale = useLocale();
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["adminActivity", page],
    queryFn: async () => (await axiosInstance.get("/api/admin/activity", { params: { page, limit: 50 } })).data as { activity: Entry[]; pagination: { pages: number } },
  });

  if (isLoading) return <p className="p-8 text-gray-500">{t("Loading...")}</p>;
  if (isError) return <p className="p-8 text-red-700">{getErrorMessage(error)}</p>;
  const pages = data?.pagination.pages || 1;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900">{t("Activity log")}</h1>
      <p className="text-gray-500 mt-1 mb-6">{t("Every change made from the admin panel, newest first.")}</p>
      {data?.activity.length ? (
        <ul className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
          {data.activity.map(entry => (
            <li key={entry._id} className="p-4 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-mono font-semibold text-gray-900">{entry.action}</span>
                <span className="text-gray-600">{new Date(entry.createdAt).toLocaleString(locale)}</span>
              </div>
              {entry.target && <p className="text-gray-600 mt-1">#{entry.target.slice(-8).toUpperCase()}</p>}
              <p className="font-mono text-xs text-gray-600 mt-1 break-all">{entry.details}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-gray-500">{t("No admin changes yet.")}</p>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40">{t("← Prev")}</button>
          <span className="text-sm text-gray-600">{page} / {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40">{t("Next →")}</button>
        </div>
      )}
    </div>
  );
}
