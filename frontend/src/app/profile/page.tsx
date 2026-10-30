"use client";
import { useState, useEffect, useContext } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { latinDigits } from "../../utils/format";
import LocationPicker from "../../components/LocationPicker";
import { BadgeCheck, Star, Store, Bike, Handshake, ChevronRight, Trash2 } from "lucide-react";
import type { ProfileAddress, Recipe } from "../../types";
import { useContent, useT, useMoney } from "../../i18n";
import { useDataSaver, setDataSaver } from "../../utils/dataSaver";
import PasswordInput from "../../components/ui/PasswordInput";
import { returnHref } from "../../utils/next";

const STATUS_STYLE: Record<string, string> = {
  Approved: "badge-green",
  Pending: "badge-yellow",
  Rejected: "badge-red",
};

const EMPTY_ADDRESS: ProfileAddress = { street: "", area: "", city: "", postcode: "", notes: "" };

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
  const money = useMoney();
  const { token, authLoading, user, setUser, refreshUser, navigate, login } = useContext(ShopContext)!;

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
  const t = useT();

  const [myRecipes, setMyRecipes] = useState<Recipe[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [khata, setKhata] = useState<KhataAccount[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [application, setApplication] = useState<Application>(null);

  useEffect(() => {
    if (!authLoading && !token) navigate.push(returnHref("/login"));
  }, [authLoading, token, navigate]);

  useEffect(() => {
    if (!user) return;
    queueMicrotask(() => {
      setName(user.name);
      setPhone(user.phone ? user.phone.replace(/^\+88/, "") : "");
      setAddress({ ...EMPTY_ADDRESS, ...user.address });
      setHouseholdSize(user.preferences?.householdSize || 1);
      setBudget(user.preferences?.budget || 0);
      setDietaryRestrictions(user.preferences?.dietaryRestrictions || []);
    });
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
        // Text still in the box counts too, or typing a diet and tapping Save would lose it
        preferences: { dietaryRestrictions: [...new Set([...dietaryRestrictions, ...(dietaryInput.trim() ? [dietaryInput.trim()] : [])])], budget, householdSize },
      });
      setUser(res.data.user);
      setDietaryInput("");
      toast.success(t("profile.saved"));
    } catch (err) {
      toast.error(getErrorMessage(err, t("profile.saveFailed")));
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
      toast.error(getErrorMessage(err, t("profile.emailFailed")));
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await axiosInstance.put("/api/user/password", passwords);
      // Other devices are now logged out; keep this one signed in with the new token
      if (user) login(res.data.token, user);
      setPasswords({ currentPassword: "", newPassword: "" });
      toast.success(t("profile.passwordChanged"));
    } catch (err) {
      toast.error(getErrorMessage(err, t("profile.passwordFailed")));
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
              ? <span className="inline-flex items-center gap-1 text-green-700 font-semibold"><BadgeCheck className="w-4 h-4" aria-hidden />{t("profile.verified")}</span>
              : <Link href="/verify-email" className="text-amber-800 font-semibold underline">{t("profile.verifyNow")}</Link>}
          </p>
          <p className="inline-flex items-center gap-1.5 font-semibold text-orange-700 mt-1"><Star className="w-4 h-4" aria-hidden />{t("profile.points", { points: user.points })}{user.role !== "user" ? ` · ${t(user.role === "delivery" ? "profile.role.delivery" : "profile.role.shopkeeper")}` : ""}</p>
        </div>
      </div>

      {invites.length > 0 && (
        <Section title={t("profile.invites")}>
          <div className="space-y-3">
            {invites.map(invite => (
              <div key={invite._id} className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-orange-50 border border-orange-200">
                <p className="flex items-center gap-2"><Bike className="w-5 h-5 text-orange-600 flex-shrink-0" aria-hidden /><span>{t("profile.inviteText", { shop: invite.storeName, place: invite.address.area || invite.address.city })}</span></p>
                <div className="flex gap-2">
                  <button onClick={() => respondToInvite(invite._id, true)} className="btn-primary btn-sm">{t("profile.accept")}</button>
                  <button onClick={() => respondToInvite(invite._id, false)} className="btn-secondary btn-sm">{t("profile.decline")}</button>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <form onSubmit={saveProfile} className="space-y-8">
        <Section title={t("profile.personal")} description={t("profile.personalHint")}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>{t("profile.name")}</Label>
              <input required value={name} maxLength={60} onChange={e => setName(e.target.value)} className="input-field" />
            </div>
            <div>
              <Label>{t("profile.phone")}</Label>
              <input type="tel" value={phone} onChange={e => setPhone(latinDigits(e.target.value))} className="input-field" placeholder="01XXXXXXXXX" />
            </div>
          </div>
        </Section>

        <Section title={t("profile.address")} description={t("profile.addressHint")}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label>{t("profile.street")}</Label>
              <input value={address.street} maxLength={200} onChange={e => setAddress({ ...address, street: e.target.value })} className="input-field" placeholder={t("profile.streetPlaceholder")} />
            </div>
            <div>
              <Label>{t("profile.area")}</Label>
              <input value={address.area} maxLength={80} onChange={e => setAddress({ ...address, area: e.target.value })} className="input-field" placeholder={t("profile.areaPlaceholder")} />
            </div>
            <div>
              <Label>{t("profile.city")}</Label>
              <input value={address.city} maxLength={60} onChange={e => setAddress({ ...address, city: e.target.value })} className="input-field" />
            </div>
            <div>
              <Label>{t("profile.postcode")}</Label>
              <input value={address.postcode} maxLength={10} onChange={e => setAddress({ ...address, postcode: e.target.value })} className="input-field" />
            </div>
            <div>
              <Label>{t("profile.notes")}</Label>
              <input value={address.notes} maxLength={300} onChange={e => setAddress({ ...address, notes: e.target.value })} className="input-field" placeholder={t("profile.notesPlaceholder")} />
            </div>
            <div className="sm:col-span-2">
              <Label>{t("profile.pin")}</Label>
              <LocationPicker value={address.location || null} onChange={location => setAddress({ ...address, location })} />
            </div>
          </div>
        </Section>

        <Section title={t("profile.household")} description={t("profile.householdHint")}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>{t("profile.people")}</Label>
              <input type="number" min={1} max={30} value={householdSize} onChange={e => setHouseholdSize(Math.max(1, Number(e.target.value)))} className="input-field" />
            </div>
            <div>
              <Label>{t("profile.budget")}</Label>
              <input type="number" min={0} value={budget} onChange={e => setBudget(Math.max(0, Number(e.target.value)))} className="input-field" />
            </div>
            <div className="sm:col-span-2">
              <Label>{t("profile.diet")}</Label>
              <div className="border border-gray-300 rounded-xl p-3 flex flex-wrap gap-2 focus-within:border-orange-500">
                {dietaryRestrictions.map(tag => (
                  <span key={tag} className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm font-medium flex items-center gap-2">
                    {tag}
                    <button type="button" onClick={() => setDietaryRestrictions(dietaryRestrictions.filter(t => t !== tag))} className="text-gray-500 hover:text-red-500" aria-label={t("profile.removeTag", { tag })}>×</button>
                  </span>
                ))}
                <input value={dietaryInput} maxLength={40} onChange={e => setDietaryInput(e.target.value)} onKeyDown={addTag} placeholder={t("profile.dietPlaceholder")} className="flex-1 outline-none min-w-[120px] bg-transparent" />
              </div>
            </div>
          </div>
        </Section>

        <button type="submit" disabled={saving} className="btn-primary btn-lg btn-block">{saving ? t("profile.saving") : t("profile.save")}</button>
      </form>

      <Section title={t("profile.partnership")}>
        {application ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-stone-700"><Store className="w-5 h-5 text-orange-600" aria-hidden /><span>
              <b>{application.storeName}</b> · {t(`profile.app.${application.status as "Active"}`)}
              {application.rejectReason ? `: ${application.rejectReason}` : ""}
            </span></p>
            <Link href={application.status === "Active" ? "/shopkeeper" : "/partner"} className="btn-secondary btn-sm">
              {application.status === "Active" ? t("profile.openShop") : t("profile.viewApplication")}<ChevronRight className="w-4 h-4" aria-hidden />
            </Link>
          </div>
        ) : user.role === "delivery" ? (
          <Link href="/delivery" className="btn-secondary"><Bike className="w-5 h-5" aria-hidden />{t("profile.openDeliveries")}</Link>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-gray-500">{t("profile.runShop")}</p>
            <Link href="/partner" className="btn-secondary btn-sm"><Handshake className="w-4 h-4" aria-hidden />{t("profile.becomePartner")}</Link>
          </div>
        )}
      </Section>

      {khata.length > 0 && (
        <Section title={t("profile.khata")}>
          <ul className="divide-y divide-gray-100">
            {khata.map(account => (
              <li key={account._id} className="py-3 flex justify-between text-sm">
                <span>{account.store?.storeName || t("profile.shop")}</span>
                <span className={account.balance > 0 ? "font-bold text-red-600" : "text-gray-500"}>
                  {account.balance > 0 ? t("profile.youOwe", { amount: money(account.balance) }) : account.balance < 0 ? t("profile.advance", { amount: money(-account.balance) }) : t("profile.settled")}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {!!user?.savedAddresses?.length && <SavedPlaces />}

      <DataSaverSetting />

      <Section title={t("profile.signIn")} description={t("profile.signInHint")}>
        <h3 className="font-semibold text-stone-900 mb-3">{t("profile.email")}</h3>
        <form onSubmit={changeEmail} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input type="email" required placeholder={t("profile.newEmail")} className="input-field" value={emailForm.newEmail} onChange={e => setEmailForm({ ...emailForm, newEmail: e.target.value })} autoComplete="email" />
          <PasswordInput required placeholder={t("profile.yourPassword")} value={emailForm.password} onChange={e => setEmailForm({ ...emailForm, password: e.target.value })} autoComplete="current-password" />
          <button type="submit" className="btn-secondary sm:col-span-2">{t("profile.changeEmail")}</button>
          <p className="text-xs text-gray-500 sm:col-span-2">{t("profile.emailHint")}</p>
        </form>
        <h3 className="font-semibold text-stone-900 mt-8 pt-6 mb-3 border-t border-stone-100">{t("profile.password")}</h3>
        <form onSubmit={changePassword} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <PasswordInput required autoComplete="current-password" placeholder={t("profile.currentPassword")} value={passwords.currentPassword} onChange={e => setPasswords({ ...passwords, currentPassword: e.target.value })} />
          <PasswordInput required minLength={8} autoComplete="new-password" placeholder={t("profile.newPassword")} value={passwords.newPassword} onChange={e => setPasswords({ ...passwords, newPassword: e.target.value })} />
          <button type="submit" className="btn-secondary sm:col-span-2">{t("profile.updatePassword")}</button>
        </form>
      </Section>

      <RecipeList title={t("profile.myRecipes")} recipes={myRecipes} showStatus empty={<>{t("profile.noRecipes")} <Link href="/recipe/upload" className="text-orange-700 font-semibold hover:underline">{t("profile.shareOne")}</Link></>} />
      <RecipeList title={t("profile.savedRecipes")} recipes={savedRecipes} empty={<>{t("profile.noSavedStart")} <Link href="/recipes" className="text-orange-700 font-semibold hover:underline">{t("profile.recipeFeed")}</Link> {t("profile.noSavedEnd")}</>} />
    </div>
  );
}

function RecipeList({ title, recipes, showStatus, empty }: { title: string; recipes: Recipe[]; showStatus?: boolean; empty: React.ReactNode }) {
  const content = useContent();
  const t = useT();
  return (
    <Section title={title}>
      {recipes.length === 0 ? (
        <p className="text-gray-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {recipes.map(r => (
            <li key={r._id} className="py-3 flex items-center justify-between gap-3">
              <Link href={`/recipe/${r._id}`} className="font-semibold text-stone-800 hover:text-orange-700 truncate">{content.title(r)}</Link>
              {showStatus && <span className={`badge ${STATUS_STYLE[r.status]}`}>{t(`profile.status.${r.status}`)}</span>}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function DataSaverSetting() {
  const t = useT();
  const on = useDataSaver();
  return (
    <Section title={t("profile.dataSaver")} description={t("profile.dataSaverHint")}>
      <label className="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={on} onChange={e => setDataSaver(e.target.checked)} className="w-5 h-5 accent-orange-600" />
        <span className="font-semibold text-stone-900">{t("profile.dataSaverOn")}</span>
      </label>
    </Section>
  );
}

// Places the user orders to for other people; new ones are added from the location picker
function SavedPlaces() {
  const t = useT();
  const { user, setUser, deliverTo, setDeliverTo } = useContext(ShopContext)!;
  const places = user?.savedAddresses || [];
  const remove = async (label: string) => {
    try {
      const res = await axiosInstance.put("/api/user/profile", { savedAddresses: places.filter(a => a.label !== label) });
      setUser(res.data.user);
      if (deliverTo?.label === label) setDeliverTo(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };
  return (
    <Section title={t("profile.places")} description={t("profile.placesHint")}>
      <ul className="divide-y divide-stone-100">
        {places.map(a => (
          <li key={a.label} className="py-3 flex items-center justify-between gap-3">
            <span>
              <span className="block font-semibold text-stone-900">{a.label}</span>
              <span className="block text-sm text-gray-500">{[a.fullName, a.phone, a.street, a.area, a.city].filter(Boolean).join(" · ")}</span>
            </span>
            <button onClick={() => remove(a.label)} className="btn-ghost !p-2 !min-h-0" aria-label={t("profile.removePlace", { label: a.label })}><Trash2 className="w-5 h-5" aria-hidden /></button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
