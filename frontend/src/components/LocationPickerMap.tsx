"use client";
import { useT, useLang } from "../i18n";
import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Circle, ZoomControl, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import type { LatLng } from "../types";

// Default marker icons don't resolve under bundlers; point them at the CDN copies
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

export const DHAKA: LatLng = { lat: 23.8103, lng: 90.4125 };

const ClickToPin = ({ onChange }: { onChange: (value: LatLng) => void }) => {
  useMapEvents({ click: (e) => onChange({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
};

const FollowPin = ({ value }: { value: LatLng | null }) => {
  const map = useMap();
  useEffect(() => {
    if (value) map.setView([value.lat, value.lng], Math.max(map.getZoom(), 15));
  }, [value, map]);
  return null;
};

type Props = { value: LatLng | null; onChange?: (value: LatLng) => void; radiusKm?: number; height?: number };

export default function LocationPickerMap({ value, onChange, radiusKm, height = 260 }: Props) {
  const t = useT();
  const lang = useLang();
  const center = value || DHAKA;
  return (
    <div className="w-full rounded-2xl overflow-hidden border border-gray-200 relative z-0" style={{ height }}>
      <MapContainer key={lang} zoomControl={false} center={[center.lat, center.lng]} zoom={value ? 15 : 12} scrollWheelZoom className="w-full h-full">
        <ZoomControl zoomInTitle={t("map.zoomIn")} zoomOutTitle={t("map.zoomOut")} />
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        {onChange && <ClickToPin onChange={onChange} />}
        <FollowPin value={value} />
        {value && <Marker title={t("map.marker")} alt={t("map.marker")} position={[value.lat, value.lng]} />}
        {value && radiusKm ? <Circle center={[value.lat, value.lng]} radius={radiusKm * 1000} pathOptions={{ color: "#ea580c", weight: 1 }} /> : null}
      </MapContainer>
    </div>
  );
}
