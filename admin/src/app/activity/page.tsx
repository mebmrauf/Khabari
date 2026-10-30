"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useT, useLocale } from "../../i18n";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";

type Entry = { _id: string; action: string; target: string; details: string; ip: string; createdAt: string };

// What each logged admin request did, in words. The log keeps the raw request for auditing.
const ACTIONS: Record<string, string> = {
  "PUT /api/admin/order/status": "Changed an order's status",
  "PUT /api/admin/order/refunded": "Processed a refund",
  "PUT /api/admin/user/suspend": "Suspended or restored a user",
  "PUT /api/admin/recipe/status": "Reviewed a recipe",
  "PUT /api/admin/store": "Decided on a shop",
  "PUT /api/admin/store/verify": "Changed a shop's Verified badge",
  "PUT /api/admin/complaint": "Decided a complaint",
  "POST /api/admin/payouts": "Recorded a shop payment",
  "PUT /api/admin/message/read": "Read a contact message",
  "PUT /api/admin/message/reply": "Replied to a message",
  "POST /api/product/add": "Added a product",
  "POST /api/product/update": "Edited a product",
  "POST /api/product/remove": "Removed a product",
  "POST /api/category/add": "Added a category",
  "POST /api/category/update": "Edited a category",
  "POST /api/category/remove": "Removed a category",
};
const ID_FIELDS = new Set(["id", "orderId", "storeId", "recipeId", "complaintId", "productId", "_id"]);

// The request's own fields (status, reason, amount...) as "label: value", without ids and long blobs
const describe = (details: string) => {
  try {
    const data = JSON.parse(details) as Record<string, unknown>;
    return Object.entries(data)
      .filter(([key, value]) => !ID_FIELDS.has(key) && value !== "" && value !== null && typeof value !== "object")
      .map(([key, value]) => `${key.replace(/([A-Z])/g, " $1").toLowerCase()}: ${String(value).slice(0, 80)}`)
      .join(" · ");
  } catch {
    return "";
  }
};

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
                <span className="font-semibold text-gray-900">{t(ACTIONS[entry.action] || "Other change")}</span>
                <span className="text-gray-600">{new Date(entry.createdAt).toLocaleString(locale)}</span>
              </div>
              {entry.target && <p className="text-gray-600 mt-1">#{entry.target.slice(-8).toUpperCase()}</p>}
              {describe(entry.details) && <p className="text-gray-600 mt-1 break-words">{describe(entry.details)}</p>}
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
