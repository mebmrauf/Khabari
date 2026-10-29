import crypto from 'crypto';

// Authenticator-app codes (TOTP, RFC 6238): the 6-digit code Google Authenticator or Authy shows
// for a shared secret, changing every 30 seconds. Used for the admin's two-step login.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const base32Encode = (buffer) => {
    let bits = '';
    for (const byte of buffer) bits += byte.toString(2).padStart(8, '0');
    return bits.match(/.{1,5}/g).map(chunk => ALPHABET[parseInt(chunk.padEnd(5, '0'), 2)]).join('');
};

const base32Decode = (text) => {
    const bits = text.toUpperCase().replace(/[^A-Z2-7]/g, '').split('').map(c => ALPHABET.indexOf(c).toString(2).padStart(5, '0')).join('');
    return Buffer.from(bits.match(/.{8}/g)?.map(byte => parseInt(byte, 2)) || []);
};

export const totp = (secret, time = Date.now(), digits = 6) => {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(time / 1000 / 30)));
    const hmac = crypto.createHmac('sha1', base32Decode(secret)).update(counter).digest();
    const offset = hmac[hmac.length - 1] & 0xf;
    const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
    return String(value).padStart(digits, '0');
};

// Accepts the previous and next 30-second code too, for a phone clock that's slightly off
export const verifyTotp = (secret, code, time = Date.now()) => {
    if (!/^\d{6}$/.test(String(code || ''))) return false;
    return [-1, 0, 1].some(step => crypto.timingSafeEqual(Buffer.from(totp(secret, time + step * 30_000)), Buffer.from(String(code))));
};
