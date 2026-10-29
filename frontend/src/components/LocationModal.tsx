"use client";
import { useContext, useState } from "react";
import { toast } from "react-toastify";
import { ShopContext } from "../context/ShopContext";
import axiosInstance from "../utils/axiosInstance";
import { getErrorMessage } from "../utils/errors";
import LocationPicker from "./LocationPicker";
import Modal from "./ui/Modal";
import type { LatLng } from "../types";
import { useT } from "../i18n";
import { cityNear } from "../utils/cities";

// Sets where orders are delivered. Logged-in users save it to their profile address.
export default function LocationModal({ onClose }: { onClose: () => void }) {
  const { user, deliveryLocation, locationLabel, setGuestLocation, setUser } = useContext(ShopContext)!;
  const [location, setLocation] = useState<LatLng | null>(deliveryLocation);
  const [area, setArea] = useState(user?.address?.area || locationLabel || "");
  const [saving, setSaving] = useState(false);
  const t = useT();

  const save = async () => {
    if (!location) return toast.error(t("location.needPin"));
    if (!area.trim()) return toast.error(t("location.needArea"));
    setSaving(true);
    try {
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
        <LocationPicker value={location} onChange={setLocation} />
        <label className="block">
          <span className="field-label">{t("location.areaName")}</span>
          <input className="input-field" value={area} maxLength={80} onChange={e => setArea(e.target.value)} placeholder={t("location.areaPlaceholder")} />
        </label>
      </div>
    </Modal>
  );
}
