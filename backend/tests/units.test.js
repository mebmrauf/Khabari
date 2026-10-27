import { convertQuantity, normalizeUnit, nameVariants } from '../utils/units.js';
import { addDays, dayRange } from '../utils/dates.js';
import { isOpenNow, distanceKm } from '../utils/shops.js';
import { normalizePhone, registerSchema, shopApplicationSchema } from '../middleware/validator.js';

describe('unit conversion', () => {
    it('normalizes unit aliases', () => {
        expect(normalizeUnit('Grams')).toBe('g');
        expect(normalizeUnit('litre')).toBe('l');
        expect(normalizeUnit('pieces')).toBe('pcs');
        expect(normalizeUnit('bunch')).toBe('bundle');
    });

    it('converts compatible units and rejects incompatible ones', () => {
        expect(convertQuantity(500, 'g', 'kg')).toBe(0.5);
        expect(convertQuantity(2, 'dozen', 'pcs')).toBe(24);
        expect(convertQuantity(1, 'kg', 'l')).toBeNull();
        expect(convertQuantity(2, 'tbsp', 'l')).toBeNull();
    });

    it('matches singular and plural ingredient names', () => {
        expect(nameVariants('Eggs')).toContain('egg');
        expect(nameVariants('Tomatoes')).toContain('tomato');
        expect(nameVariants('Onion')).toContain('onions');
    });
});

describe('shop hours (Bangladesh time)', () => {
    const at = (dhakaTime) => new Date(`2026-01-01T${dhakaTime}:00+06:00`);
    const shop = (openTime, closeTime, acceptingOrders = true) => ({ openTime, closeTime, acceptingOrders });

    it('handles normal hours', () => {
        expect(isOpenNow(shop('08:00', '22:00'), at('09:30'))).toBe(true);
        expect(isOpenNow(shop('08:00', '22:00'), at('22:00'))).toBe(false);
        expect(isOpenNow(shop('08:00', '22:00'), at('07:59'))).toBe(false);
    });

    it('handles shops open past midnight', () => {
        expect(isOpenNow(shop('18:00', '02:00'), at('01:00'))).toBe(true);
        expect(isOpenNow(shop('18:00', '02:00'), at('12:00'))).toBe(false);
    });

    it('is closed when the shop paused orders', () => {
        expect(isOpenNow(shop('00:00', '00:00', false), at('12:00'))).toBe(false);
        expect(isOpenNow(shop('00:00', '00:00'), at('12:00'))).toBe(true);
    });
});

describe('distance', () => {
    it('measures roughly the distance between two Dhaka areas', () => {
        // Badda to Gulshan 1 is about 2.5 km
        const d = distanceKm({ lat: 23.7806, lng: 90.4258 }, { lat: 23.7808, lng: 90.4006 });
        expect(d).toBeGreaterThan(2);
        expect(d).toBeLessThan(3);
    });
});

describe('phone numbers and NIDs', () => {
    it('normalizes Bangladeshi mobile numbers', () => {
        expect(normalizePhone('01712345678')).toBe('+8801712345678');
        expect(normalizePhone('+8801712345678')).toBe('+8801712345678');
        expect(registerSchema.safeParse({ name: 'Ab', email: 'a@b.com', password: '12345678', phone: '017 1234-5678' }).data.phone).toBe('+8801712345678');
        expect(registerSchema.safeParse({ name: 'Ab', email: 'a@b.com', password: '12345678', phone: '01212345678' }).success).toBe(false);
    });

    it('accepts only 10, 13 or 17 digit NIDs', () => {
        const base = { storeName: 'S', phone: '01712345678', street: 'x', city: 'Dhaka', lat: 23.7, lng: 90.4 };
        expect(shopApplicationSchema.safeParse({ ...base, nidNumber: '1234567890' }).success).toBe(true);
        expect(shopApplicationSchema.safeParse({ ...base, nidNumber: '12345' }).success).toBe(false);
    });
});

describe('dates', () => {
    it('adds days across month boundaries', () => {
        expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
        expect(dayRange('2026-12-30', 3)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
    });
});

describe('Bangla ingredient units', () => {
    it('converts translated recipe units without changing the quantity', () => {
        expect(convertQuantity(500, 'গ্রাম', 'kg')).toBe(0.5);
        expect(convertQuantity(250, 'মিলি', 'l')).toBe(0.25);
        expect(convertQuantity(2, 'ডজন', 'pcs')).toBe(24);
        expect(convertQuantity(1, 'কেজি', 'kg')).toBe(1);
    });
});
