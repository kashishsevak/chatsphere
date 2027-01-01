import { readToken } from "../utils/token.js";
import { handleError, httpError } from "../utils/errors.js";

export const verifytoken = async (req, res, next) => {
    try {
        const { token } = req.cookies;

        if (!token) {
            throw httpError(401, "Please login first.");
        }

        req.user = { id: await readToken(token) };

        return next();
    } catch (error) {
        return handleError(res, error);
    }
};
