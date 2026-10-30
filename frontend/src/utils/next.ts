// After logging in or verifying, users go back to the page they came from (?next=...).
// Only same-site paths are allowed, so a crafted link can't send them to another website.
export const safeNext = (next: string | null | undefined, fallback = "/") =>
  next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;

export const nextPath = (fallback = "/") =>
  typeof window === "undefined" ? fallback : safeNext(new URLSearchParams(window.location.search).get("next"), fallback);

// Link to the login (or verify) page that returns the user to where they are now
export const returnHref = (page: "/login" | "/verify-email", from?: string) => {
  const here = from ?? (typeof window === "undefined" ? "/" : window.location.pathname + window.location.search);
  return here === "/" ? page : `${page}?next=${encodeURIComponent(here)}`;
};

// Where each role starts: shopkeepers and riders work from their dashboard, everyone else from the shop front
export const homeFor = (role: string | null | undefined) =>
  role === "shopkeeper" ? "/shopkeeper" : role === "delivery" ? "/delivery" : "/";
