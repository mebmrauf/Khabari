// Error with an HTTP status code; thrown from controllers and turned into a JSON response by errorHandler
class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

export default HttpError;
