import { randomUUID } from "node:crypto";
import { extname } from "node:path";
import cloudinary from "../configs/cloudinary.js";
import { httpError } from "../utils/errors.js";

const imageTypes = ["image/png", "image/jpeg", "image/gif", "image/webp"];

export const isImage = (file) => imageTypes.includes(file.mimetype);

export const uploadToCloudinary = (file, { imagesOnly = false } = {}) => {
    if (imagesOnly && !isImage(file)) {
        throw httpError(400, "Choose a PNG, JPG, GIF or WEBP image.");
    }

    if (!process.env.CLOUDINARY_URL) {
        throw httpError(503, "File uploads are not set up. Add CLOUDINARY_URL to the server .env file.");
    }

    const type = isImage(file) ? "image" : "file";
    const resourceType = type === "image" ? "image" : "raw";
    // raw files keep their extension so they download correctly
    const publicId = type === "image" ? randomUUID() : randomUUID() + extname(file.originalname);

    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder: "chatsphere", public_id: publicId, resource_type: resourceType },
            (error, result) => {
                if (error) {
                    console.error("Cloudinary upload failed:", error);
                    return reject(httpError(502, "Upload failed. Please try again."));
                }

                resolve({ url: result.secure_url, id: `${resourceType}:${result.public_id}`, type });
            }
        );

        stream.end(file.buffer);
    });
};

export const removeFromCloudinary = async (fileId) => {
    if (!fileId) return;

    const separator = fileId.indexOf(":");

    try {
        await cloudinary.uploader.destroy(fileId.slice(separator + 1), {
            resource_type: fileId.slice(0, separator),
            invalidate: true
        });
    } catch (error) {
        console.error("Cloudinary file deletion failed:", error);
    }
};
