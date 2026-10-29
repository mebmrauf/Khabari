"use client";
import { useState } from "react";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useT, type TranslationKey } from "../../i18n";
import LocationPicker from "../LocationPicker";
import type { LatLng } from "../../types";
import type { MyShop } from "./types";
import { latinDigits } from "../../utils/format";

// Defined outside the form so inputs keep focus while typing. Wraps the input in a <label>
// unless it holds several controls (opening hours, map).
const Field = ({ label, plain, children }: { label: TranslationKey; plain?: boolean; children: React.ReactNode }) => {
  const t = useT();
  const Tag = plain ? "div" : "label";
  return (
    <Tag className="block">
      <span className="field-label">{t(label)}</span>
      {children}
    </Tag>
  );
};

export default function SettingsTab({ store, onChange }: { store: MyShop; onChange: () => void }) {
  const t = useT();
  const [form, setForm] = useState({
    storeName: store.storeName,
    phone: store.phone.replace(/^\+88/, ""),
    street: store.address.street,
    area: store.address.area,
    city: store.address.city,
    openTime: store.openTime,
    closeTime: store.closeTime,
    deliveryRadiusKm: String(store.deliveryRadiusKm),
    deliveryFee: String(store.deliveryFee),
    minOrder: String(store.minOrder),
  });
  const [location, setLocation] = useState<LatLng>(store.location);
  const [saving, setSaving] = useState(false);

  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: ["phone"].includes(key) ? latinDigits(e.target.value) : e.target.value }),
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axiosInstance.put("/api/shopkeeper/store", {
        ...form,
        deliveryRadiusKm: Number(form.deliveryRadiusKm),
        deliveryFee: Number(form.deliveryFee),
        minOrder: Number(form.minOrder),
        lat: location.lat,
        lng: location.lng,
      });
      toast.success(t("shop.saved"));
      onChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="panel p-6 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="shop.settings.name"><input required maxLength={80} className="input-field" {...field("storeName")} /></Field>
        <Field label="shop.settings.phone"><input required type="tel" className="input-field" {...field("phone")} /></Field>
        <Field label="shop.settings.address"><input required maxLength={200} className="input-field" {...field("street")} /></Field>
        <Field label="shop.settings.area"><input maxLength={80} className="input-field" {...field("area")} /></Field>
        <Field label="shop.settings.city"><input required maxLength={60} className="input-field" {...field("city")} /></Field>
        <Field label="shop.settings.hours" plain>
          <div className="flex items-center gap-2">
            <input type="time" required aria-label={t("shop.opens")} className="input-field" {...field("openTime")} />
            <span aria-hidden>–</span>
            <input type="time" required aria-label={t("shop.closes")} className="input-field" {...field("closeTime")} />
          </div>
        </Field>
        <Field label="shop.settings.radius"><input type="number" min={0.5} max={15} step={0.5} required className="input-field" {...field("deliveryRadiusKm")} /></Field>
        <Field label="shop.settings.fee"><input type="number" min={0} max={1000} required className="input-field" {...field("deliveryFee")} /></Field>
        <Field label="shop.settings.min"><input type="number" min={0} required className="input-field" {...field("minOrder")} /></Field>
      </div>
      <Field label="shop.settings.location" plain>
        <LocationPicker value={location} onChange={setLocation} radiusKm={Number(form.deliveryRadiusKm) || undefined} />
      </Field>
      <button type="submit" disabled={saving} className="btn-primary btn-lg btn-block">{saving ? "..." : t("shop.save")}</button>
    </form>
  );
}
