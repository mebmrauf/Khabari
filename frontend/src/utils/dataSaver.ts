"use client";
import { useSyncExternalStore } from "react";

// Data saver: product and shop photos are replaced by icons, so a page costs a few KB on a metered 3G
// connection. On by default when the phone's own data-saver setting is on; the customer can switch it.
const KEY = "dataSaver";
const EVENT = "datasaver:change";

const read = () => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved === "on";
  } catch { /* storage blocked */ }
  return Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
};

const subscribe = (onChange: () => void) => {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
};

export const setDataSaver = (on: boolean) => {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(EVENT));
};

// The server renders with photos; the saved choice applies once the page is in the browser
export const useDataSaver = () => useSyncExternalStore(subscribe, read, () => false);
