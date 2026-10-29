"use client";
import LocationPicker from "./LocationPicker";
import { useT } from "../i18n";
import type { OrderAddress, User, LatLng } from "../types";
import { latinDigits } from "../utils/format";
import { cityNear } from "../utils/cities";

export const EMPTY_ADDRESS: OrderAddress = { fullName: "", phone: "", street: "", area: "", city: "", notes: "" };

// Starts checkout from the profile: name, phone and saved address
export const addressFromProfile = (user: User | null, fallbackLocation: LatLng | null): OrderAddress => ({
  fullName: user?.name || "",
  phone: user?.phone ? user.phone.replace(/^\+88/, "") : "",
  street: user?.address?.street || "",
  area: user?.address?.area || "",
  city: user?.address?.city || cityNear(user?.address?.location || fallbackLocation),
  notes: user?.address?.notes || "",
  location: user?.address?.location || fallbackLocation || undefined,
});

export const isAddressComplete = (a: OrderAddress) =>
  Boolean(a.fullName.trim() && a.phone.trim() && a.street.trim() && a.city.trim() && a.location);

const Field = ({ label, optional, wide, children }: { label: string; optional?: string; wide?: boolean; children: React.ReactNode }) => (
  <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
    <span className="field-label">{label}{optional && <span className="font-normal text-gray-500"> {optional}</span>}</span>
    {children}
  </label>
);

export default function AddressForm({ value, onChange }: { value: OrderAddress; onChange: (address: OrderAddress) => void }) {
  const t = useT();
  const optional = t("address.optional");
  const field = (key: keyof Omit<OrderAddress, "location">) => ({
    value: value[key] || "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...value, [key]: ["phone"].includes(key) ? latinDigits(e.target.value) : e.target.value }),
  });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Field label={t("address.fullName")}><input required className="input-field" autoComplete="name" {...field("fullName")} /></Field>
      <Field label={t("address.phone")}><input required type="tel" inputMode="tel" className="input-field" placeholder="01XXXXXXXXX" autoComplete="tel" {...field("phone")} /></Field>
      <Field label={t("address.street")} wide><input required className="input-field" placeholder={t("address.streetPlaceholder")} autoComplete="street-address" {...field("street")} /></Field>
      <Field label={t("address.area")} optional={optional}><input className="input-field" placeholder={t("address.areaPlaceholder")} {...field("area")} /></Field>
      <Field label={t("address.city")}><input required className="input-field" autoComplete="address-level2" {...field("city")} /></Field>
      <Field label={t("address.notes")} optional={optional} wide><textarea rows={2} className="input-field resize-none" placeholder={t("address.notesPlaceholder")} {...field("notes")} /></Field>
      <div className="sm:col-span-2">
        <span className="field-label">{t("address.map")}</span>
        <LocationPicker value={value.location || null} onChange={location => onChange({ ...value, location })} height={220} />
      </div>
    </div>
  );
}
