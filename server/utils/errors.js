export const httpError = (status, message) => Object.assign(new Error(message), { status });

// one error response shape for every controller
export const handleError = (res, error) => {
    let status = error.status || 500;

    if (["CastError", "ValidationError", "MulterError"].includes(error.name)) {
        status = 400;
    }

    if (status === 500) {
        console.error("Internal server error:", error);
    }

    return res.status(status).json({
        success: false,
        message: status === 500 ? "Something went wrong." : error.message
    });
};
