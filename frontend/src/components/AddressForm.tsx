"use client";
import LocationPicker from "./LocationPicker";
import type { OrderAddress, User, LatLng } from "../types";

export const EMPTY_ADDRESS: OrderAddress = { fullName: "", phone: "", street: "", area: "", city: "Dhaka", notes: "" };

// Starts checkout from the profile: name, phone and saved address
export const addressFromProfile = (user: User | null, fallbackLocation: LatLng | null): OrderAddress => ({
  fullName: user?.name || "",
  phone: user?.phone ? user.phone.replace(/^\+88/, "") : "",
  street: user?.address?.street || "",
  area: user?.address?.area || "",
  city: user?.address?.city || "Dhaka",
  notes: user?.address?.notes || "",
  location: user?.address?.location || fallbackLocation || undefined,
});

export const isAddressComplete = (a: OrderAddress) =>
  Boolean(a.fullName.trim() && a.phone.trim() && a.street.trim() && a.city.trim() && a.location);

const Field = ({ label, optional, wide, children }: { label: string; optional?: boolean; wide?: boolean; children: React.ReactNode }) => (
  <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
    <span className="field-label">{label}{optional && <span className="font-normal text-gray-500"> (optional)</span>}</span>
    {children}
  </label>
);

export default function AddressForm({ value, onChange }: { value: OrderAddress; onChange: (address: OrderAddress) => void }) {
  const field = (key: keyof Omit<OrderAddress, "location">) => ({
    value: value[key] || "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...value, [key]: e.target.value }),
  });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Field label="Full name"><input required className="input-field" autoComplete="name" {...field("fullName")} /></Field>
      <Field label="Mobile number"><input required type="tel" inputMode="tel" className="input-field" placeholder="01XXXXXXXXX" autoComplete="tel" {...field("phone")} /></Field>
      <Field label="House and road" wide><input required className="input-field" placeholder="e.g. House 12, Road 5" autoComplete="street-address" {...field("street")} /></Field>
      <Field label="Area" optional><input className="input-field" placeholder="e.g. Badda" {...field("area")} /></Field>
      <Field label="City"><input required className="input-field" autoComplete="address-level2" {...field("city")} /></Field>
      <Field label="Note for the rider" optional wide><textarea rows={2} className="input-field resize-none" placeholder="Landmark, floor, gate code" {...field("notes")} /></Field>
      <div className="sm:col-span-2">
        <span className="field-label">Exact location on the map</span>
        <LocationPicker value={value.location || null} onChange={location => onChange({ ...value, location })} height={220} />
      </div>
    </div>
  );
}
