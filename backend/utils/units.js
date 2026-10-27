// Unit handling for turning recipe ingredient amounts into catalogue product quantities

const UNIT_ALIASES = {
    'কেজি': 'kg', 'কিলোগ্রাম': 'kg', 'গ্রাম': 'g', 'লিটার': 'l', 'মিলি': 'ml', 'মিলিলিটার': 'ml',
    'পিস': 'pcs', 'টি': 'pcs', 'ডজন': 'dozen', 'প্যাকেট': 'pack', 'প্যাক': 'pack', 'আঁটি': 'bundle',

    g: 'g', gm: 'g', gram: 'g', grams: 'g',
    kg: 'kg', kgs: 'kg', kilo: 'kg', kilogram: 'kg', kilograms: 'kg',
    ml: 'ml', milliliter: 'ml', millilitre: 'ml', milliliters: 'ml',
    l: 'l', ltr: 'l', liter: 'l', litre: 'l', liters: 'l', litres: 'l',
    pc: 'pcs', pcs: 'pcs', piece: 'pcs', pieces: 'pcs',
    dozen: 'dozen', dz: 'dozen',
    pack: 'pack', packs: 'pack', packet: 'pack', packets: 'pack',
    bundle: 'bundle', bundles: 'bundle', bunch: 'bundle', bunches: 'bundle',
};

// Base unit and multiplier for each convertible unit
const CONVERSIONS = {
    g: ['kg', 0.001], kg: ['kg', 1],
    ml: ['l', 0.001], l: ['l', 1],
    pcs: ['pcs', 1], dozen: ['pcs', 12],
};

export const normalizeName = (name = '') => name.trim().toLowerCase().replace(/\s+/g, ' ');

export const normalizeUnit = (unit = '') => {
    const u = unit.trim().toLowerCase().replace(/\.$/, '');
    return UNIT_ALIASES[u] || u;
};

// Converts `quantity` of `fromUnit` into `toUnit`; returns null when the units are incompatible
export const convertQuantity = (quantity, fromUnit, toUnit) => {
    const from = normalizeUnit(fromUnit);
    const to = normalizeUnit(toUnit);
    if (from === to) return quantity;

    const fromConv = CONVERSIONS[from];
    const toConv = CONVERSIONS[to];
    if (!fromConv || !toConv || fromConv[0] !== toConv[0]) return null;

    return (quantity * fromConv[1]) / toConv[1];
};

// Name variants used to match an ingredient name against product names and aliases
export const nameVariants = (name) => {
    const n = normalizeName(name);
    const variants = new Set([n]);
    if (n.endsWith('es')) variants.add(n.slice(0, -2));
    if (n.endsWith('s')) variants.add(n.slice(0, -1));
    variants.add(`${n}s`);
    return [...variants];
};
