import fs from 'fs/promises';
import { v2 as cloudinary } from 'cloudinary';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import HttpError from './httpError.js';

// Uploads multer temp files to Cloudinary and always removes the temp files afterwards
export const uploadImages = async (files = [], folder = 'khabari') => {
    try {
        if (files.length === 0) return [];
        if (!isCloudinaryConfigured()) throw new HttpError(503, 'Image uploads are not configured on the server');

        return await Promise.all(files.map(async (file) => {
            const result = await cloudinary.uploader.upload(file.path, { resource_type: 'image', folder });
            return result.secure_url;
        }));
    } finally {
        await Promise.all(files.map(file => fs.unlink(file.path).catch(() => {})));
    }
};

// Flattens multer's upload.fields() result into a single array
export const collectFiles = (files, fieldNames) =>
    fieldNames.flatMap(name => files?.[name] || []);
