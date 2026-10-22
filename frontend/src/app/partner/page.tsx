"use client";
import { useContext, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import LocationPicker from "../../components/LocationPicker";
import PageHeader from "../../components/ui/PageHeader";
import { ShoppingCart, NotebookPen, Bike, Wallet, CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import type { LatLng } from "../../types";

type Application = {
  storeName: string;
  phone: string;
  address: { street: string; area: string; city: string };
  location: { coordinates: [number, number] };
  status: "Pending" | "Active" | "Suspended" | "Rejected";
  rejectReason: string;
  nidNumber: string;
  tradeLicense: string;
  deliveryRadiusKm: number;
  deliveryFee: number;
  minOrder: number;
  openTime: string;
  closeTime: string;
};

const BENEFITS = [
  { icon: ShoppingCart, title: "New customers", text: "Families nearby find your shop when they plan their week's meals." },
  { icon: NotebookPen, title: "Digital baki khata", text: "Track what regular customers owe you. No more lost notebooks." },
  { icon: Bike, title: "Your own riders", text: "Invite your delivery staff, or deliver yourself. Cash or online payments." },
  { icon: Wallet, title: "No stock risk", text: "Sell what you already stock, at your own prices." },
];

export default function Partner() {
  const { token, user, authLoading, navigate, refreshUser } = useContext(ShopContext)!;
  const [application, setApplication] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [location, setLocation] = useState<LatLng | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [form, setForm] = useState({
    storeName: "", phone: "", street: "", area: "", city: "Dhaka", nidNumber: "", tradeLicense: "",
    deliveryRadiusKm: "3", deliveryFee: "60", minOrder: "0", openTime: "08:00", closeTime: "22:00",
  });

  useEffect(() => {
    if (authLoading) return;
    if (!token) { setLoading(false); return; }
    axiosInstance.get("/api/shopkeeper/application")
      .then(res => {
        const app: Application | null = res.data.store;
        setApplication(app);
        if (app) {
          // Pre-fill so a rejected application can be corrected and sent again
          setForm({
            storeName: app.storeName, phone: app.phone.replace(/^\+88/, ""), street: app.address.street, area: app.address.area, city: app.address.city,
            nidNumber: app.nidNumber, tradeLicense: app.tradeLicense, deliveryRadiusKm: String(app.deliveryRadiusKm), deliveryFee: String(app.deliveryFee),
            minOrder: String(app.minOrder), openTime: app.openTime, closeTime: app.closeTime,
          });
          setLocation({ lat: app.location.coordinates[1], lng: app.location.coordinates[0] });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token, authLoading]);

  // Approved while this page was open: refresh the role so the dashboard opens
  useEffect(() => {
    if (application?.status === "Active" && user?.role !== "shopkeeper") refreshUser();
  }, [application, user, refreshUser]);

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value }),
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!location) return toast.error("Pin your shop on the map");
    setSubmitting(true);
    try {
      const data = new FormData();
      Object.entries(form).forEach(([key, value]) => data.append(key, value));
      data.append("lat", String(location.lat));
      data.append("lng", String(location.lng));
      photos.forEach(photo => data.append("photos", photo));
      const res = await axiosInstance.post("/api/shopkeeper/apply", data, { timeout: 60000 });
      setApplication(res.data.store);
      toast.success(res.data.message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(getErrorMessage(err, "Couldn't send your application"));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || authLoading) return <div className="page page-medium"><div className="skeleton h-72 rounded-2xl" /></div>;

  const canApply = token && user?.emailVerified && user.role === "user" && (!application || application.status === "Rejected");

  return (
    <div className="page page-medium space-y-6">
      <PageHeader eyebrow="For shop owners" title="Grow your mudi dokan with Khabari" description="Get orders from families in your area, manage prices from your phone and keep your baki khata digital. Free to join." />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {BENEFITS.map(({ icon: Icon, title, text }) => (
          <div key={title} className="panel p-5 flex gap-4">
            <span className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0"><Icon className="w-6 h-6" aria-hidden /></span>
            <div>
              <p className="font-bold text-stone-900">{title}</p>
              <p className="text-gray-500">{text}</p>
            </div>
          </div>
        ))}
      </div>

      {application && application.status !== "Rejected" ? (
        <div className={`rounded-2xl p-5 sm:p-6 border flex gap-4 ${application.status === "Active" ? "bg-green-50 border-green-200" : application.status === "Suspended" ? "bg-red-50 border-red-200" : "bg-amber-50 border-amber-200"}`}>
          {application.status === "Active" ? <CheckCircle2 className="w-7 h-7 text-green-700 flex-shrink-0" aria-hidden /> : application.status === "Suspended" ? <AlertTriangle className="w-7 h-7 text-red-700 flex-shrink-0" aria-hidden /> : <Clock className="w-7 h-7 text-amber-700 flex-shrink-0" aria-hidden />}
          <div>
            <h2 className="text-lg font-bold text-stone-900">{application.storeName}</h2>
            {application.status === "Pending" && <p className="text-amber-900 mt-1">Your application is being reviewed. We&apos;ll email you once it&apos;s checked, usually within 2 working days.</p>}
            {application.status === "Active" && <><p className="text-green-900 mt-1">Your shop is approved and live.</p><Link href="/shopkeeper" className="btn-primary btn-sm mt-3">Open my shop dashboard</Link></>}
            {application.status === "Suspended" && <p className="text-red-800 mt-1">Your shop is suspended{application.rejectReason ? `: ${application.rejectReason}` : ""}. Contact us to resolve it.</p>}
          </div>
        </div>
      ) : !token ? (
        <div className="text-center panel p-8">
          <p className="text-stone-700 mb-4">Create a Khabari account first, then come back here to apply.</p>
          <Link href="/login" className="btn-primary">Sign up / Log in</Link>
        </div>
      ) : !user?.emailVerified ? (
        <div className="text-center panel p-8">
          <p className="text-stone-700 mb-4">Verify your email before applying.</p>
          <Link href="/verify-email" className="btn-primary">Verify email</Link>
        </div>
      ) : user.role !== "user" ? (
        <p className="text-center text-gray-500">Riders can&apos;t open a shop with the same account.</p>
      ) : null}

      {canApply && (
        <form onSubmit={submit} className="panel p-5 sm:p-8 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-stone-900">{application ? "Update and apply again" : "Apply as a partner shop"}</h2>
            {application?.rejectReason && <p className="mt-2 flex items-start gap-2 text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2"><AlertTriangle className="w-5 h-5 flex-shrink-0" aria-hidden />What to fix: {application.rejectReason}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Shop name *"><input required maxLength={80} className="input-field" {...field("storeName")} /></Field>
            <Field label="Shop mobile *"><input required type="tel" placeholder="01XXXXXXXXX" className="input-field" {...field("phone")} /></Field>
            <Field label="Street address *" wide><input required maxLength={200} className="input-field" placeholder="Shop no, road" {...field("street")} /></Field>
            <Field label="Area"><input maxLength={80} className="input-field" placeholder="e.g. Merul Badda" {...field("area")} /></Field>
            <Field label="City *"><input required maxLength={60} className="input-field" {...field("city")} /></Field>
            <Field label="Shop location on the map *" wide plain>
              <LocationPicker value={location} onChange={setLocation} radiusKm={Number(form.deliveryRadiusKm) || undefined} />
            </Field>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <Field label="Opens"><input type="time" required className="input-field" {...field("openTime")} /></Field>
            <Field label="Closes"><input type="time" required className="input-field" {...field("closeTime")} /></Field>
            <Field label="Delivery radius (km)"><input type="number" min={0.5} max={15} step={0.5} required className="input-field" {...field("deliveryRadiusKm")} /></Field>
            <Field label="Delivery fee (৳)"><input type="number" min={0} max={1000} required className="input-field" {...field("deliveryFee")} /></Field>
            <Field label="Minimum order (৳)"><input type="number" min={0} required className="input-field" {...field("minOrder")} /></Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Owner's NID number *"><input required inputMode="numeric" pattern="\d{10}|\d{13}|\d{17}" title="10, 13 or 17 digits" className="input-field" {...field("nidNumber")} /></Field>
            <Field label="Trade licence number (if any)"><input maxLength={40} className="input-field" {...field("tradeLicense")} /></Field>
            <Field label="Shop photos (up to 3)" wide>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => setPhotos(Array.from(e.target.files || []).slice(0, 3))} className="block w-full text-sm file:mr-3 file:btn-secondary file:!min-h-10 file:cursor-pointer" />
              <p className="field-hint">A clear photo of the shop front helps us verify you faster.</p>
            </Field>
          </div>

          <p className="text-sm text-gray-500">Your NID and trade licence are only seen by the Khabari team for verification.</p>
          <button type="submit" disabled={submitting} className="btn-primary btn-lg btn-block">{submitting ? "Sending..." : "Send application"}</button>
        </form>
      )}
    </div>
  );
}

// Wraps inputs in a <label> so the visible text names the field; the map uses a plain container
const Field = ({ label, wide, plain, children }: { label: string; wide?: boolean; plain?: boolean; children: React.ReactNode }) => {
  const Tag = plain ? "div" : "label";
  return (
    <Tag className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="field-label">{label}</span>
      {children}
    </Tag>
  );
};
