import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs';
import path from 'path';
import { config } from '../config';

const hasCloudinary = !!(
  config.cloudinary.cloudName &&
  config.cloudinary.apiKey &&
  config.cloudinary.apiSecret
);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
  });
  console.log('Cloudinary service initialized successfully.');
} else {
  console.warn(
    'Cloudinary configuration missing. File uploads will fall back to local disk storage (/uploads).'
  );
  // Ensure local uploads directory exists
  const uploadDir = path.join(__dirname, '../../../uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
}

interface UploadResult {
  url: string;
  publicId: string;
}

export async function uploadFile(
  filePath: string,
  folder: string = 'groundnut_intel'
): Promise<UploadResult> {
  if (hasCloudinary) {
    try {
      const result = await cloudinary.uploader.upload(filePath, {
        folder: folder,
        resource_type: 'auto',
      });
      return {
        url: result.secure_url,
        publicId: result.public_id,
      };
    } catch (error) {
      console.error('Cloudinary upload failure, falling back to local simulation:', error);
    }
  }

  // Fallback: Copy file to static uploads folder
  const filename = `${Date.now()}-${path.basename(filePath)}`;
  const destination = path.join(__dirname, '../../../uploads', filename);

  fs.copyFileSync(filePath, destination);
  
  // Return server URL path
  return {
    url: `/uploads/${filename}`,
    publicId: filename,
  };
}

export function validateFileType(mimetype: string, allowedTypes: string[]): boolean {
  return allowedTypes.includes(mimetype);
}
