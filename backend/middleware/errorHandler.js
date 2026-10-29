import fs from 'fs/promises';
import multer from 'multer';
import HttpError from '../utils/httpError.js';

export const notFound = (req, res, next) => {
    next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

// Uploaded photos are written to a temp folder before validation runs; a rejected request must
// delete them, or repeated bad uploads slowly fill the server's disk.
export const removeUploads = (req) => {
    const files = Array.isArray(req.files) ? req.files : Object.values(req.files || {}).flat();
    if (req.file) files.push(req.file);
    for (const file of files) fs.unlink(file.path).catch(() => {});
};

const errorHandler = (err, req, res, next) => {
    removeUploads(req);
    let status = err.status || err.statusCode || 500;
    let message = err.message || 'Something went wrong';

    if (err.name === 'CastError') {
        status = 400;
        message = `Invalid value for ${err.path}`;
    } else if (err.name === 'ValidationError') {
        status = 400;
        message = Object.values(err.errors)[0]?.message || 'Invalid data';
    } else if (err.name === 'VersionError') {
        status = 409;
        message = 'This order was just updated. Refresh and try again.';
    } else if (err.code === 11000) {
        status = 409;
        message = `Already exists: ${Object.keys(err.keyValue || {}).join(', ')}`;
    } else if (err instanceof multer.MulterError) {
        status = 400;
        message = err.code === 'LIMIT_FILE_SIZE' ? 'Each image must be 5 MB or smaller' : err.message;
    } else if (err.type === 'entity.parse.failed') {
        status = 400;
        message = 'Request body is not valid JSON';
    }

    const isProduction = process.env.NODE_ENV === 'production';
    if (status >= 500) console.error(err);

    res.status(status).json({
        success: false,
        message: status >= 500 && isProduction ? 'Something went wrong, please try again' : message,
        ...(status >= 500 && !isProduction ? { stack: err.stack } : {}),
    });
};

export default errorHandler;
