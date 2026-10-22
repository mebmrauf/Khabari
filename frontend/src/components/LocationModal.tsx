"use client";
import { useContext, useState } from "react";
import { toast } from "react-toastify";
import { ShopContext } from "../context/ShopContext";
import axiosInstance from "../utils/axiosInstance";
import { getErrorMessage } from "../utils/errors";
import LocationPicker from "./LocationPicker";
import Modal from "./ui/Modal";
import type { LatLng } from "../types";

// Sets where orders are delivered. Logged-in users save it to their profile address.
export default function LocationModal({ onClose }: { onClose: () => void }) {
  const { user, deliveryLocation, locationLabel, setGuestLocation, setUser } = useContext(ShopContext)!;
  const [location, setLocation] = useState<LatLng | null>(deliveryLocation);
  const [area, setArea] = useState(user?.address?.area || locationLabel || "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!location) return toast.error("Pin your location on the map");
    if (!area.trim()) return toast.error("Enter your area, for example Badda");
    setSaving(true);
    try {
      if (user) {
        const address = { street: "", city: "Dhaka", postcode: "", notes: "", ...user.address, area: area.trim(), location };
        const res = await axiosInstance.put("/api/user/profile", { address });
        setUser(res.data.user);
      } else {
        setGuestLocation(location, area.trim());
      }
      toast.success("Delivery location saved");
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to save location"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Where should we deliver?"
      description="We'll show the shops that deliver to this spot."
      onClose={onClose}
      footer={<>
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={save} disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save location"}</button>
      </>}
    >
      <div className="space-y-4">
        <LocationPicker value={location} onChange={setLocation} />
        <label className="block">
          <span className="field-label">Area name</span>
          <input className="input-field" value={area} maxLength={80} onChange={e => setArea(e.target.value)} placeholder="e.g. Merul Badda" />
        </label>
      </div>
    </Modal>
  );
}
