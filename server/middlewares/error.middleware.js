import { handleError, httpError } from "../utils/errors.js";

export const notFound = (req, res) => handleError(res, httpError(404, "Route not found."));

// errors thrown before a controller runs (bad JSON, upload too large)
export const errorHandler = (error, req, res, next) => {
    if (error.code === "LIMIT_FILE_SIZE") {
        return handleError(res, httpError(413, "File is too large (5 MB max)."));
    }

    return handleError(res, error);
};
