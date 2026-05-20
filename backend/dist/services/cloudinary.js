"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadFile = uploadFile;
exports.validateFileType = validateFileType;
const cloudinary_1 = require("cloudinary");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const config_1 = require("../config");
const hasCloudinary = !!(config_1.config.cloudinary.cloudName &&
    config_1.config.cloudinary.apiKey &&
    config_1.config.cloudinary.apiSecret);
if (hasCloudinary) {
    cloudinary_1.v2.config({
        cloud_name: config_1.config.cloudinary.cloudName,
        api_key: config_1.config.cloudinary.apiKey,
        api_secret: config_1.config.cloudinary.apiSecret,
    });
    console.log('Cloudinary service initialized successfully.');
}
else {
    console.warn('Cloudinary configuration missing. File uploads will fall back to local disk storage (/uploads).');
    // Ensure local uploads directory exists
    const uploadDir = path_1.default.join(__dirname, '../../../uploads');
    if (!fs_1.default.existsSync(uploadDir)) {
        fs_1.default.mkdirSync(uploadDir, { recursive: true });
    }
}
async function uploadFile(filePath, folder = 'groundnut_intel') {
    if (hasCloudinary) {
        try {
            const result = await cloudinary_1.v2.uploader.upload(filePath, {
                folder: folder,
                resource_type: 'auto',
            });
            return {
                url: result.secure_url,
                publicId: result.public_id,
            };
        }
        catch (error) {
            console.error('Cloudinary upload failure, falling back to local simulation:', error);
        }
    }
    // Fallback: Copy file to static uploads folder
    const filename = `${Date.now()}-${path_1.default.basename(filePath)}`;
    const destination = path_1.default.join(__dirname, '../../../uploads', filename);
    fs_1.default.copyFileSync(filePath, destination);
    // Return server URL path
    return {
        url: `/uploads/${filename}`,
        publicId: filename,
    };
}
function validateFileType(mimetype, allowedTypes) {
    return allowedTypes.includes(mimetype);
}
