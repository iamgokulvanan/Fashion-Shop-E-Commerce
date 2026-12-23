import fs from 'fs';
import { cloudinary } from '../config/cloudinary';
import { env } from '../config/env';

export interface UploadedImageResult {
  url: string;
  provider: 'cloudinary' | 'local';
  publicId?: string;
}

export async function uploadProductImage(file: Express.Multer.File): Promise<UploadedImageResult> {
  if (env.isCloudinaryConfigured) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder: 'fashionhub/products',
        resource_type: 'image',
      });
      // Remove temporary local file once uploaded to Cloudinary
      fs.promises.unlink(file.path).catch(() => {});
      return {
        url: result.secure_url,
        provider: 'cloudinary',
        publicId: result.public_id,
      };
    } catch (err) {
      console.warn('Cloudinary upload failed; keeping validated local file.', (err as Error).message);
    }
  }

  return {
    url: `/uploads/${file.filename}`,
    provider: 'local',
  };
}
