import multer from 'multer';
import HttpError from '../utils/httpError.js';

export const notFound = (req, res, next) => {
    next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

const errorHandler = (err, req, res, next) => {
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
