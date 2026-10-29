// The Khabari mark: a smiling bazar bag with a fresh leaf, on the brand orange.
// Drawn as shapes (not text) so it looks the same on every phone. Used by both apps' headers and
// by scripts/brand-icons.mjs, which renders the app icons and favicons from it.
export const BRAND_ORANGE = '#c2410c';
export const LEAF_GREEN = '#22c55e';

export const logoShapes = {
    viewBox: '0 0 112 112',
    handle: 'M41 45v-6a15 15 0 0 1 30 0v6',
    bag: 'M29 45h54l-4 43q-1 7-8 7H41q-7 0-8-7z',
    smile: 'M44 64q12 11 24 0',
    leaf: 'M74 26q9-15 22-13q-4 14-22 13z',
};

// Standalone SVG. `maskable` fills the whole square and keeps the drawing inside the middle 80%,
// which Android crops to circles and rounded squares; `rounded` gives the tile its corners.
export const logoSvg = ({ rounded = true, maskable = false } = {}) => {
    const s = logoShapes;
    const art = `<path d="${s.handle}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`
        + `<path d="${s.bag}" fill="#fff"/>`
        + `<path d="${s.smile}" fill="none" stroke="${BRAND_ORANGE}" stroke-width="5" stroke-linecap="round"/>`
        + `<path d="${s.leaf}" fill="${LEAF_GREEN}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${s.viewBox}">`
        + `<rect width="112" height="112" rx="${rounded && !maskable ? 26 : 0}" fill="${BRAND_ORANGE}"/>`
        + (maskable ? `<g transform="translate(56 54) scale(.72) translate(-56 -54)">${art}</g>` : art)
        + '</svg>';
};
