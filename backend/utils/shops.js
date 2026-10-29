import storeModel from '../models/storeModel.js';
import { MAX_SHOP_SEARCH_KM } from '../config/constants.js';

// Current "HH:MM" in Bangladesh time, regardless of the server's timezone
const dhakaTime = (now = new Date()) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit', hour12: false }).format(now);

export const isOpenNow = (store, now = new Date()) => {
    if (!store.acceptingOrders) return false;
    const time = dhakaTime(now);
    const { openTime, closeTime } = store;
    if (openTime === closeTime) return true; // open 24 hours
    return openTime < closeTime
        ? time >= openTime && time < closeTime
        : time >= openTime || time < closeTime; // open past midnight
};

// Great-circle distance in km between {lat, lng} points
export const distanceKm = (a, b) => {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
};

export const storePoint = (store) => ({ lat: store.location.coordinates[1], lng: store.location.coordinates[0] });

export const deliversTo = (store, location) =>
    Boolean(location) && distanceKm(storePoint(store), location) <= store.deliveryRadiusKm;

// Only what shop lists show. Reviews, verification documents and the full inventory stay in the
// database: loading them for every shop within 15 km would be megabytes per request in dense areas.
const LIST_FIELDS = {
    storeName: 1, phone: 1, address: 1, location: 1, deliveryRadiusKm: 1, deliveryFee: 1, minOrder: 1,
    openTime: 1, closeTime: 1, acceptingOrders: 1, photos: 1, rating: 1,
    reviewCount: 1, usualDeliveryMinutes: 1, verified: 1,
};

// Active shops whose own delivery radius covers the location, nearest first.
// `fields` adds to the projection, e.g. the part of the inventory the caller needs.
export const findDeliveringStores = async (location, fields = {}) => {
    const stores = await storeModel.find({
        status: 'Active',
        location: {
            $nearSphere: {
                $geometry: { type: 'Point', coordinates: [location.lng, location.lat] },
                $maxDistance: MAX_SHOP_SEARCH_KM * 1000,
            },
        },
    }, { ...LIST_FIELDS, ...fields }).lean();

    return stores
        .map(store => ({ store, distanceKm: Math.round(distanceKm(storePoint(store), location) * 10) / 10 }))
        .filter(({ store, distanceKm: d }) => d <= store.deliveryRadiusKm);
};

// Public view of a shop (no verification documents, inventory or reviews)
export const publicStore = (store, extra = {}) => ({
    _id: store._id,
    storeName: store.storeName,
    phone: store.phone,
    address: store.address,
    location: storePoint(store),
    deliveryRadiusKm: store.deliveryRadiusKm,
    deliveryFee: store.deliveryFee,
    minOrder: store.minOrder,
    openTime: store.openTime,
    closeTime: store.closeTime,
    acceptingOrders: store.acceptingOrders,
    isOpen: isOpenNow(store),
    photos: store.photos,
    rating: store.rating,
    reviewCount: store.reviewCount || 0,
    usualDeliveryMinutes: store.usualDeliveryMinutes ?? null,
    verified: Boolean(store.verified),
    ...extra,
});
