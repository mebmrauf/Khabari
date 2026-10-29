import { useT, useLang } from "../i18n";
import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, ZoomControl, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MAP_TILE_URL, MAP_ATTRIBUTION } from '../utils/mapTiles';

// Fix for default marker icons in React Leaflet
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const RecenterAutomatically = ({ lat, lng }: { lat: number, lng: number }) => {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng]);
  }, [lat, lng, map]);
  return null;
}

export default function MapComponent({ lat, lng }: { lat: number, lng: number }) {
  const t = useT();
  const lang = useLang();
  return (
    <div className="w-full h-64 rounded-2xl overflow-hidden border border-gray-200 mt-4 relative z-0">
      <MapContainer key={lang} zoomControl={false} center={[lat, lng]} zoom={15} scrollWheelZoom={false} className="w-full h-full">
        <ZoomControl zoomInTitle={t("map.zoomIn")} zoomOutTitle={t("map.zoomOut")} />
        <TileLayer
          url={MAP_TILE_URL}
          attribution={MAP_ATTRIBUTION}
        />
        <Marker title={t("map.marker")} alt={t("map.marker")} position={[lat, lng]}>
          <Popup>
            {t("map.driverHere")}
          </Popup>
        </Marker>
        <RecenterAutomatically lat={lat} lng={lng} />
      </MapContainer>
    </div>
  );
}
