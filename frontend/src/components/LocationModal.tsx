"use client";
import { useContext, useState } from "react";
import { toast } from "react-toastify";
import { ShopContext } from "../context/ShopContext";
import axiosInstance from "../utils/axiosInstance";
import { getErrorMessage } from "../utils/errors";
import LocationPicker from "./LocationPicker";
import Modal from "./ui/Modal";
import type { LatLng, SavedAddress } from "../types";
import { useT } from "../i18n";
import { cityNear, AREAS, areaLocation } from "../utils/cities";

// Sets where orders are delivered. Logged-in users save it to their profile address.
export default function LocationModal({ onClose }: { onClose: () => void }) {
  const { user, deliveryLocation, locationLabel, setGuestLocation, setUser, deliverTo, setDeliverTo, lang } = useContext(ShopContext)!;
  const [location, setLocation] = useState<LatLng | null>(deliveryLocation);
  const [area, setArea] = useState(user?.address?.area || locationLabel || "");
  const [saving, setSaving] = useState(false);
  // Ordering for parents or someone else: the pin is saved as their place, not the user's own address
  const [forOther, setForOther] = useState(false);
  const [label, setLabel] = useState("");
  const t = useT();

  const save = async () => {
    if (!location) return toast.error(t("location.needPin"));
    if (!area.trim()) return toast.error(t("location.needArea"));
    setSaving(true);
    try {
      if (user && forOther) {
        if (!label.trim()) return toast.error(t("location.needLabel"));
        const place: SavedAddress = { label: label.trim(), fullName: "", phone: "", street: "", area: area.trim(), city: cityNear(location), notes: "", location };
        const others = (user.savedAddresses || []).filter(a => a.label !== place.label);
        if (others.length >= 5) return toast.error(t("location.tooMany"));
        const res = await axiosInstance.put("/api/user/profile", { savedAddresses: [...others, place] });
        setUser(res.data.user);
        setDeliverTo(place);
        toast.success(t("location.saved"));
        onClose();
        return;
      }
      // A pin set here is the user's own address again
      setDeliverTo(null);
      if (user) {
        const address = { street: "", postcode: "", notes: "", ...user.address, city: user.address?.city || cityNear(location), area: area.trim(), location };
        const res = await axiosInstance.put("/api/user/profile", { address });
        setUser(res.data.user);
      } else {
        setGuestLocation(location, area.trim());
      }
      toast.success(t("location.saved"));
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, t("location.saveFailed")));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={t("location.title")}
      description={t("location.description")}
      onClose={onClose}
      footer={<>
        <button onClick={onClose} className="btn-secondary">{t("common.cancel")}</button>
        <button onClick={save} disabled={saving} className="btn-primary">{saving ? t("common.saving") : t("location.save")}</button>
      </>}
    >
      <div className="space-y-4">
        {!!user?.savedAddresses?.length && (
          <div>
            <p className="field-label">{t("location.savedPlaces")}</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => { setDeliverTo(null); onClose(); }} aria-pressed={!deliverTo} className={`btn-sm rounded-full border px-4 font-semibold ${!deliverTo ? "bg-stone-900 border-stone-900 text-white" : "bg-white border-stone-300 text-stone-700"}`}>{t("location.myAddress")}</button>
              {user.savedAddresses.map(a => (
                <button key={a.label} onClick={() => { setDeliverTo(a); onClose(); }} aria-pressed={deliverTo?.label === a.label}
                  className={`btn-sm rounded-full border px-4 font-semibold ${deliverTo?.label === a.label ? "bg-stone-900 border-stone-900 text-white" : "bg-white border-stone-300 text-stone-700"}`}>{a.label}</button>
              ))}
            </div>
          </div>
        )}
        <LocationPicker value={location} onChange={setLocation} />
        <label className="block">
          <span className="field-label">{t("location.areaName")}</span>
          <input className="input-field" value={area} maxLength={80} list="khabari-areas" placeholder={t("location.areaPlaceholder")}
            onChange={e => { setArea(e.target.value); const hit = areaLocation(e.target.value); if (hit) setLocation(hit); }} />
          <datalist id="khabari-areas">{AREAS.map(a => <option key={a.en} value={lang === "bn" ? a.bn : a.en} />)}</datalist>
          <span className="field-hint">{t("location.pinDecides")}</span>
        </label>
        {user && (
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={forOther} onChange={e => setForOther(e.target.checked)} className="w-5 h-5 accent-orange-600" />
            <span className="font-semibold text-stone-900">{t("location.forOther")}</span>
          </label>
        )}
        {forOther && (
          <label className="block">
            <span className="field-label">{t("location.placeName")}</span>
            <input className="input-field" value={label} maxLength={40} onChange={e => setLabel(e.target.value)} placeholder={t("location.placeNameHint")} />
          </label>
        )}
      </div>
    </Modal>
  );
}
