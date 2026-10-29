import crypto from 'crypto';
import { base32Encode } from '../utils/totp.js';

// Turns on two-step login for the admin: prints a new secret to put in ADMIN_TOTP_SECRET and a link
// to add it to Google Authenticator or Authy (paste it, or turn it into a QR code). Free; no SMS.
const secret = base32Encode(crypto.randomBytes(20));
const email = process.env.ADMIN_EMAIL || 'admin';
console.log(`ADMIN_TOTP_SECRET=${secret}`);
console.log(`\nAdd to your authenticator app (enter the key above, or open this link on the phone):`);
console.log(`otpauth://totp/Khabari:${encodeURIComponent(email)}?secret=${secret}&issuer=Khabari`);
