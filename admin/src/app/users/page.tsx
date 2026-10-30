"use client";
import { useT, useLocale } from "../../i18n";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useDialog } from "../../components/ui/DialogProvider";
import { BadgeCheck } from "lucide-react";

type User = {
  _id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  phone?: string;
  role: "user" | "shopkeeper" | "delivery";
  points: number;
  riderOf?: { storeName: string } | null;
  address?: { area?: string; city?: string };
  createdAt: string;
  suspended?: boolean;
};

const ROLE_STYLE: Record<string, string> = {
  shopkeeper: "bg-blue-100 text-blue-700",
  delivery: "bg-orange-100 text-orange-700",
  user: "bg-gray-100 text-gray-700",
};

const ROLE_LABEL: Record<string, string> = { user: "Customer", shopkeeper: "Shopkeeper", delivery: "Rider" };

const PAGE_SIZE = 50;

// Roles change through shop approval (Shops & Applications) and shop rider invitations, not here
export default function Users() {
  const t = useT();
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const dialog = useDialog();
  const queryClient = useQueryClient();
  // Suspending ends the account's sessions at once; restoring lets them log in again
  const suspend = useMutation({
    mutationFn: async ({ id, suspended }: { id: string; suspended: boolean }) => (await axiosInstance.put("/api/admin/user/suspend", { id, suspended })).data,
    onSuccess: (data) => { toast.success(data.message); queryClient.invalidateQueries({ queryKey: ["adminUsers"] }); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
  const toggleSuspended = async (user: User) => {
    const suspended = !user.suspended;
    const ok = await dialog.confirm({
      title: t(suspended ? `Suspend ${user.name}?` : `Restore ${user.name}?`),
      message: t(suspended ? "They are logged out everywhere and can't log in until restored." : "They can log in and order again."),
      confirmLabel: t(suspended ? "Suspend" : "Restore"),
      danger: suspended,
    });
    if (ok) suspend.mutate({ id: user._id, suspended });
  };

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["adminUsers", query, role, page],
    queryFn: async () => (await axiosInstance.get("/api/admin/users", { params: { q: query || undefined, role: role || undefined, page, limit: PAGE_SIZE } })).data as { users: User[]; pagination: { pages: number; total: number } },
  });

  const users = data?.users || [];
  const pages = data?.pagination.pages || 1;

  return (
    <div>
      <div className="space-y-3 mb-6">
        <h1 className="text-2xl font-bold text-gray-900"> {t("Users")} <span className="text-gray-500 text-lg">({data?.pagination.total ?? 0})</span></h1>
        <div className="flex flex-wrap gap-2">
          <select value={role} onChange={e => { setRole(e.target.value); setPage(1); }} className="input-field !w-auto">
            <option value=""> {t("All roles")} </option>
            <option value="user"> {t("Customers")} </option>
            <option value="shopkeeper"> {t("Shopkeepers")} </option>
            <option value="delivery"> {t("Riders")} </option>
          </select>
          <input value={search} onChange={e => setSearch(e.target.value)} aria-label={t("Search users")} placeholder={t("Search name, email or phone...")} className="input-field sm:max-w-xs flex-1 min-w-56" />
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
        <table className="stack-table w-full text-left text-sm">
          <thead className="bg-gray-50 border-b border-gray-200 font-semibold text-gray-600">
            <tr>
              <th className="p-4"> {t("Name")} </th>
              <th className="p-4"> {t("Email")} </th>
              <th className="p-4"> {t("Phone")} </th>
              <th className="p-4"> {t("Area")} </th>
              <th className="p-4"> {t("Points")} </th>
              <th className="p-4"> {t("Role")} </th>
              <th className="p-4"> {t("Joined")} </th>
              <th className="p-4"><span className="sr-only">{t("Actions")}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading ? (
              <tr><td colSpan={8} className="p-8 text-center text-gray-500"> {t("Loading users...")} </td></tr>
            ) : isError ? (
              <tr><td colSpan={8} className="p-8 text-center text-red-700">{getErrorMessage(error)}</td></tr>
            ) : users.map((user) => (
              <tr key={user._id} className="hover:bg-gray-50">
                <td className="p-4 font-bold text-gray-800">{user.name}</td>
                <td data-label={t("Email")} className="p-4 text-gray-600"><span>{user.email} {user.emailVerified ? <BadgeCheck className="inline w-4 h-4 text-green-600 -mt-0.5" aria-label={t("Verified")} /> : <span className="text-xs text-amber-600"> {t("unverified")} </span>}</span></td>
                <td data-label={t("Phone")} className="p-4 text-gray-600">{user.phone || "—"}</td>
                <td data-label={t("Area")} className="p-4 text-gray-600">{[user.address?.area, user.address?.city].filter(Boolean).join(", ") || "—"}</td>
                <td data-label={t("Points")} className="p-4 text-gray-600">{user.points}</td>
                <td data-label={t("Role")} className="p-4">
                  <span><span className={`px-3 py-1 rounded-full text-xs font-bold ${ROLE_STYLE[user.role]}`}>{t(ROLE_LABEL[user.role])}</span>
                  {user.riderOf && <span className="block text-xs text-gray-500 mt-1"> {t("for")} {user.riderOf.storeName}</span>}</span>
                </td>
                <td data-label={t("Joined")} className="p-4 text-gray-500">{new Date(user.createdAt).toLocaleDateString(locale)}</td>
                <td className="p-4 md:text-right">
                  {user.suspended && <span className="block text-xs font-bold text-red-700 mb-1">{t("Suspended")}</span>}
                  <button disabled={suspend.isPending} onClick={() => toggleSuspended(user)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border disabled:opacity-50 ${user.suspended ? "border-gray-300 text-gray-700" : "border-red-200 text-red-700 hover:bg-red-50"}`}>
                    {t(user.suspended ? "Restore" : "Suspend")}
                  </button>
                </td>
              </tr>
            ))}
            {!isLoading && !isError && users.length === 0 && (
              <tr><td colSpan={8} className="p-8 text-center text-gray-500"> {t("No users found.")} </td></tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-4">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40"> {t("← Prev")} </button>
          <span className="text-sm text-gray-500"> {t(`Page ${page} of ${pages}`)}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40"> {t("Next →")} </button>
        </div>
      )}
    </div>
  );
}
