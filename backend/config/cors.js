// Allowed browser origins, from CORS_ORIGINS (comma-separated). Defaults match the dev ports:
// frontend on 3000, admin on 5174.
export const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5174')
    .split(',')
    .map(origin => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
