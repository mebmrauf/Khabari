"use client";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "../../utils/axiosInstance";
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
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading } = useQuery({
    queryKey: ["adminUsers", query, role, page],
    queryFn: async () => (await axiosInstance.get("/api/admin/users", { params: { q: query || undefined, role: role || undefined, page, limit: PAGE_SIZE } })).data as { users: User[]; pagination: { pages: number; total: number } },
  });

  const users = data?.users || [];
  const pages = data?.pagination.pages || 1;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Users <span className="text-gray-400 text-lg">({data?.pagination.total ?? 0})</span></h1>
        <div className="flex flex-wrap gap-2">
          <select value={role} onChange={e => { setRole(e.target.value); setPage(1); }} className="input-field !w-auto">
            <option value="">All roles</option>
            <option value="user">Customers</option>
            <option value="shopkeeper">Shopkeepers</option>
            <option value="delivery">Riders</option>
          </select>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email or phone..." className="input-field max-w-xs" />
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 border-b border-gray-200 font-semibold text-gray-600">
            <tr>
              <th className="p-4">Name</th>
              <th className="p-4">Email</th>
              <th className="p-4">Phone</th>
              <th className="p-4">Area</th>
              <th className="p-4">Points</th>
              <th className="p-4">Role</th>
              <th className="p-4">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {isLoading ? (
              <tr><td colSpan={7} className="p-8 text-center text-gray-500">Loading users...</td></tr>
            ) : users.map((user) => (
              <tr key={user._id} className="hover:bg-gray-50">
                <td className="p-4 font-bold text-gray-800">{user.name}</td>
                <td className="p-4 text-gray-600">{user.email} {user.emailVerified ? <BadgeCheck className="inline w-4 h-4 text-green-600 -mt-0.5" aria-label="Verified" /> : <span className="text-xs text-amber-600">unverified</span>}</td>
                <td className="p-4 text-gray-600">{user.phone || "—"}</td>
                <td className="p-4 text-gray-600">{[user.address?.area, user.address?.city].filter(Boolean).join(", ") || "—"}</td>
                <td className="p-4 text-gray-600">{user.points}</td>
                <td className="p-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${ROLE_STYLE[user.role]}`}>{ROLE_LABEL[user.role]}</span>
                  {user.riderOf && <span className="block text-xs text-gray-400 mt-1">for {user.riderOf.storeName}</span>}
                </td>
                <td className="p-4 text-gray-500">{new Date(user.createdAt).toLocaleDateString("en-GB")}</td>
              </tr>
            ))}
            {!isLoading && users.length === 0 && (
              <tr><td colSpan={7} className="p-8 text-center text-gray-500">No users found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-4">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40">← Prev</button>
          <span className="text-sm text-gray-500">Page {page} of {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40">Next →</button>
        </div>
      )}
    </div>
  );
}
