"use client";
import { useState, useEffect, useContext } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { money } from "../../utils/format";
import LocationPicker from "../../components/LocationPicker";
import { BadgeCheck, Star, Store, Bike, Handshake, ChevronRight } from "lucide-react";
import type { ProfileAddress, Recipe } from "../../types";

const STATUS_STYLE: Record<string, string> = {
  Approved: "badge-green",
  Pending: "badge-yellow",
  Rejected: "badge-red",
};

const EMPTY_ADDRESS: ProfileAddress = { street: "", area: "", city: "Dhaka", postcode: "", notes: "" };

type KhataAccount = { _id: string; balance: number; store: { storeName: string; phone: string } | null };
type Invite = { _id: string; storeName: string; address: { area: string; city: string } };
type Application = { _id: string; storeName: string; status: string; rejectReason: string } | null;

const Section = ({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) => (
  <section className="panel p-5 sm:p-7">
    <h2 className="text-lg font-bold text-stone-900">{title}</h2>
    {description && <p className="text-gray-500 mt-0.5">{description}</p>}
    <div className="mt-5">{children}</div>
  </section>
);

const Label = ({ children }: { children: React.ReactNode }) => <span className="field-label">{children}</span>;

export default function UserProfile() {
  const { token, authLoading, user, setUser, refreshUser, navigate } = useContext(ShopContext)!;

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState<ProfileAddress>(EMPTY_ADDRESS);
  const [householdSize, setHouseholdSize] = useState(1);
  const [budget, setBudget] = useState(0);
  const [dietaryInput, setDietaryInput] = useState("");
  const [dietaryRestrictions, setDietaryRestrictions] = useState<string[]>([]);
  const [emailForm, setEmailForm] = useState({ newEmail: "", password: "" });
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });
  const [saving, setSaving] = useState(false);

  const [myRecipes, setMyRecipes] = useState<Recipe[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [khata, setKhata] = useState<KhataAccount[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [application, setApplication] = useState<Application>(null);

  useEffect(() => {
    if (!authLoading && !token) navigate.push("/login");
  }, [authLoading, token, navigate]);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone ? user.phone.replace(/^\+88/, "") : "");
    setAddress({ ...EMPTY_ADDRESS, ...user.address });
    setHouseholdSize(user.preferences?.householdSize || 1);
    setBudget(user.preferences?.budget || 0);
    setDietaryRestrictions(user.preferences?.dietaryRestrictions || []);
  }, [user]);

  useEffect(() => {
    if (!token) return;
    axiosInstance.get("/api/recipe/mine").then(res => setMyRecipes(res.data.recipes)).catch(() => {});
    axiosInstance.get("/api/recipe/saved").then(res => setSavedRecipes(res.data.recipes)).catch(() => {});
    axiosInstance.get("/api/user/khata").then(res => setKhata(res.data.accounts)).catch(() => {});
    axiosInstance.get("/api/user/rider-invites").then(res => setInvites(res.data.invites)).catch(() => {});
    axiosInstance.get("/api/shopkeeper/application").then(res => setApplication(res.data.store)).catch(() => {});
  }, [token]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await axiosInstance.put("/api/user/profile", {
        name,
        phone,
        address,
        preferences: { dietaryRestrictions, budget, householdSize },
      });
      setUser(res.data.user);
      toast.success("Profile saved!");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to save profile"));
    } finally {
      setSaving(false);
    }
  };

  const changeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await axiosInstance.put("/api/user/email", emailForm);
      setUser(res.data.user);
      setEmailForm({ newEmail: "", password: "" });
      toast.success(res.data.message);
      navigate.push("/verify-email");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to change email"));
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axiosInstance.put("/api/user/password", passwords);
      setPasswords({ currentPassword: "", newPassword: "" });
      toast.success("Password changed");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to change password"));
    }
  };

  const respondToInvite = async (storeId: string, accept: boolean) => {
    try {
      const res = await axiosInstance.post(accept ? "/api/rider/accept" : "/api/rider/decline", { storeId });
      toast.success(res.data.message);
      setInvites(invites.filter(i => i._id !== storeId));
      if (accept) {
        await refreshUser();
        navigate.push("/delivery");
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const addTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && dietaryInput.trim()) {
      e.preventDefault();
      if (!dietaryRestrictions.includes(dietaryInput.trim())) setDietaryRestrictions([...dietaryRestrictions, dietaryInput.trim()]);
      setDietaryInput("");
    }
  };

  if (authLoading || !user) return <div className="page page-narrow"><div className="skeleton h-72 rounded-2xl" /></div>;

  return (
    <div className="page page-narrow space-y-6">
      <div className="panel p-5 flex items-center gap-4">
        <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center text-orange-700 font-bold text-2xl flex-shrink-0">
          {user.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900 truncate">{user.name}</h1>
          <p className="flex flex-wrap items-center gap-x-2 text-gray-500">
            <span className="truncate">{user.email}</span>
            {user.emailVerified
              ? <span className="inline-flex items-center gap-1 text-green-700 font-semibold"><BadgeCheck className="w-4 h-4" aria-hidden />Verified</span>
              : <Link href="/verify-email" className="text-amber-800 font-semibold underline">Verify now</Link>}
          </p>
          <p className="inline-flex items-center gap-1.5 font-semibold text-orange-700 mt-1"><Star className="w-4 h-4" aria-hidden />{user.points} reward points{user.role !== "user" ? ` · ${user.role === "delivery" ? "Rider" : "Shopkeeper"}` : ""}</p>
        </div>
      </div>

      {invites.length > 0 && (
        <Section title="Delivery invitations">
          <div className="space-y-3">
            {invites.map(invite => (
              <div key={invite._id} className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-orange-50 border border-orange-200">
                <p className="flex items-center gap-2"><Bike className="w-5 h-5 text-orange-600 flex-shrink-0" aria-hidden /><span><b>{invite.storeName}</b> ({invite.address.area || invite.address.city}) wants you to deliver their orders.</span></p>
                <div className="flex gap-2">
                  <button onClick={() => respondToInvite(invite._id, true)} className="btn-primary btn-sm">Accept</button>
                  <button onClick={() => respondToInvite(invite._id, false)} className="btn-secondary btn-sm">Decline</button>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <form onSubmit={saveProfile} className="space-y-8">
        <Section title="Personal details" description="Used for deliveries. Your phone number is optional.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Name</Label>
              <input required value={name} maxLength={60} onChange={e => setName(e.target.value)} className="input-field" />
            </div>
            <div>
              <Label>Mobile number (optional)</Label>
              <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className="input-field" placeholder="01XXXXXXXXX" />
            </div>
          </div>
        </Section>

        <Section title="Delivery address" description="Pin your home so we can show shops that deliver to you.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label>House, road</Label>
              <input value={address.street} maxLength={200} onChange={e => setAddress({ ...address, street: e.target.value })} className="input-field" placeholder="House 12, Road 5" />
            </div>
            <div>
              <Label>Area</Label>
              <input value={address.area} maxLength={80} onChange={e => setAddress({ ...address, area: e.target.value })} className="input-field" placeholder="e.g. Badda" />
            </div>
            <div>
              <Label>City</Label>
              <input value={address.city} maxLength={60} onChange={e => setAddress({ ...address, city: e.target.value })} className="input-field" />
            </div>
            <div>
              <Label>Postcode</Label>
              <input value={address.postcode} maxLength={10} onChange={e => setAddress({ ...address, postcode: e.target.value })} className="input-field" />
            </div>
            <div>
              <Label>Delivery notes</Label>
              <input value={address.notes} maxLength={300} onChange={e => setAddress({ ...address, notes: e.target.value })} className="input-field" placeholder="Landmark, floor..." />
            </div>
            <div className="sm:col-span-2">
              <Label>Pin your home on the map</Label>
              <LocationPicker value={address.location || null} onChange={location => setAddress({ ...address, location })} />
            </div>
          </div>
        </Section>

        <Section title="Household and meal planning" description="Helps the AI planner suggest the right amounts and recipes.">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>People in your household</Label>
              <input type="number" min={1} max={30} value={householdSize} onChange={e => setHouseholdSize(Math.max(1, Number(e.target.value)))} className="input-field" />
            </div>
            <div>
              <Label>Weekly food budget (৳, 0 = no limit)</Label>
              <input type="number" min={0} value={budget} onChange={e => setBudget(Math.max(0, Number(e.target.value)))} className="input-field" />
            </div>
            <div className="sm:col-span-2">
              <Label>Dietary restrictions (type and press Enter)</Label>
              <div className="border border-gray-300 rounded-xl p-3 flex flex-wrap gap-2 focus-within:border-orange-500">
                {dietaryRestrictions.map(tag => (
                  <span key={tag} className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm font-medium flex items-center gap-2">
                    {tag}
                    <button type="button" onClick={() => setDietaryRestrictions(dietaryRestrictions.filter(t => t !== tag))} className="text-gray-400 hover:text-red-500" aria-label={`Remove ${tag}`}>×</button>
                  </span>
                ))}
                <input value={dietaryInput} maxLength={40} onChange={e => setDietaryInput(e.target.value)} onKeyDown={addTag} placeholder="e.g. No beef" className="flex-1 outline-none min-w-[120px] bg-transparent" />
              </div>
            </div>
          </div>
        </Section>

        <button type="submit" disabled={saving} className="btn-primary btn-lg btn-block">{saving ? "Saving..." : "Save changes"}</button>
      </form>

      <Section title="Shop partnership">
        {application ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-stone-700"><Store className="w-5 h-5 text-orange-600" aria-hidden /><span>
              <b>{application.storeName}</b> — {application.status === "Active" ? "approved and live" : application.status === "Pending" ? "under review" : application.status.toLowerCase()}
              {application.rejectReason ? `: ${application.rejectReason}` : ""}
            </span></p>
            <Link href={application.status === "Active" ? "/shopkeeper" : "/partner"} className="btn-secondary btn-sm">
              {application.status === "Active" ? "Open my shop" : "View application"}<ChevronRight className="w-4 h-4" aria-hidden />
            </Link>
          </div>
        ) : user.role === "delivery" ? (
          <Link href="/delivery" className="btn-secondary"><Bike className="w-5 h-5" aria-hidden />Open my deliveries</Link>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-gray-500">Run a grocery shop? Get orders from families nearby.</p>
            <Link href="/partner" className="btn-secondary btn-sm"><Handshake className="w-4 h-4" aria-hidden />Become a partner</Link>
          </div>
        )}
      </Section>

      {khata.length > 0 && (
        <Section title="My baki (credit) with shops">
          <ul className="divide-y divide-gray-100">
            {khata.map(account => (
              <li key={account._id} className="py-3 flex justify-between text-sm">
                <span>{account.store?.storeName || "Shop"}</span>
                <span className={account.balance > 0 ? "font-bold text-red-600" : "text-gray-500"}>
                  {account.balance > 0 ? `You owe ${money(account.balance)}` : account.balance < 0 ? `Advance ${money(-account.balance)}` : "Settled"}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Email">
        <form onSubmit={changeEmail} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input type="email" required placeholder="New email" className="input-field" value={emailForm.newEmail} onChange={e => setEmailForm({ ...emailForm, newEmail: e.target.value })} autoComplete="email" />
          <input type="password" required placeholder="Your password" className="input-field" value={emailForm.password} onChange={e => setEmailForm({ ...emailForm, password: e.target.value })} autoComplete="current-password" />
          <button type="submit" className="btn-secondary sm:col-span-2">Change email</button>
          <p className="text-xs text-gray-500 sm:col-span-2">We&apos;ll send a code to the new address to verify it.</p>
        </form>
      </Section>

      <Section title="Change password">
        <form onSubmit={changePassword} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input type="password" required autoComplete="current-password" placeholder="Current password" className="input-field" value={passwords.currentPassword} onChange={e => setPasswords({ ...passwords, currentPassword: e.target.value })} />
          <input type="password" required minLength={8} autoComplete="new-password" placeholder="New password (min 8)" className="input-field" value={passwords.newPassword} onChange={e => setPasswords({ ...passwords, newPassword: e.target.value })} />
          <button type="submit" className="btn-secondary sm:col-span-2">Update password</button>
        </form>
      </Section>

      <RecipeList title="My recipes" recipes={myRecipes} showStatus empty={<>You haven&apos;t shared a recipe yet. <Link href="/recipe/upload" className="text-orange-700 font-semibold hover:underline">Share one</Link></>} />
      <RecipeList title="Saved recipes" recipes={savedRecipes} empty={<>Save recipes from the <Link href="/recipes" className="text-orange-700 font-semibold hover:underline">recipe feed</Link> to find them here.</>} />
    </div>
  );
}

function RecipeList({ title, recipes, showStatus, empty }: { title: string; recipes: Recipe[]; showStatus?: boolean; empty: React.ReactNode }) {
  return (
    <Section title={title}>
      {recipes.length === 0 ? (
        <p className="text-gray-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {recipes.map(r => (
            <li key={r._id} className="py-3 flex items-center justify-between gap-3">
              <Link href={`/recipe/${r._id}`} className="font-semibold text-stone-800 hover:text-orange-700 truncate">{r.title}</Link>
              {showStatus && <span className={`badge ${STATUS_STYLE[r.status]}`}>{r.status}</span>}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
