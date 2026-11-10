import multer from 'multer';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import HttpError from '../utils/httpError.js';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

const storage = multer.diskStorage({
    destination: os.tmpdir(),
    // Random names so concurrent uploads with the same original filename never collide
    filename: (req, file, callback) => {
        callback(null, `${Date.now()}-${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
    }
});

const fileFilter = (req, file, callback) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) return callback(null, true);
    callback(new HttpError(400, 'Only JPEG, PNG, WebP, GIF or AVIF images are allowed'));
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 4,
        fieldNestingDepth: 5,
        fieldArrayIndexLimit: 100,
    },
});

export default upload;
