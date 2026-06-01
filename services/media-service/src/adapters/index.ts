import * as fs from 'fs';
import * as path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../config';

export interface StorageAdapter {
  upload(fileBuffer: Buffer, fileName: string, mimeType: string): Promise<string>;
}

/**
 * Concrete Adapter: Cloudinary Cloud Storage
 */
export class CloudinaryStorageAdapter implements StorageAdapter {
  constructor() {
    cloudinary.config({
      cloud_name: config.cloudinary.cloudName,
      api_key: config.cloudinary.apiKey,
      api_secret: config.cloudinary.apiSecret,
    });
  }

  async upload(fileBuffer: Buffer, fileName: string, mimeType: string): Promise<string> {
    return new Promise((resolve, reject) => {
      console.log(`[Cloudinary Adapter] Initializing streaming upload for ${fileName}...`);
      
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'auto',
          public_id: path.parse(fileName).name,
          folder: 'chatly_media',
        },
        (error, result) => {
          if (error) {
            console.error('[Cloudinary Adapter] Upload failed:', error);
            return reject(new Error(`Cloudinary upload failed: ${error.message}`));
          }
          if (!result || !result.secure_url) {
            return reject(new Error('Cloudinary secure url not resolved in payload'));
          }
          console.log(`[Cloudinary Adapter] Upload successful: ${result.secure_url}`);
          resolve(result.secure_url);
        }
      );

      uploadStream.end(fileBuffer);
    });
  }
}

/**
 * Concrete Adapter: Local Filesystem Storage (Fallback)
 */
export class LocalStorageAdapter implements StorageAdapter {
  constructor() {
    // Ensure upload directory exists
    if (!fs.existsSync(config.local.uploadDir)) {
      fs.mkdirSync(config.local.uploadDir, { recursive: true });
      console.log(`[Local Adapter] Created upload directory at: ${config.local.uploadDir}`);
    }
  }

  async upload(fileBuffer: Buffer, fileName: string, mimeType: string): Promise<string> {
    console.log(`[Local Adapter] Storing ${fileName} on filesystem...`);
    
    // Generate a unique filename to avoid overwrites
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(fileName);
    const uniqueFileName = `${path.basename(fileName, ext)}-${uniqueSuffix}${ext}`;
    const filePath = path.join(config.local.uploadDir, uniqueFileName);

    await fs.promises.writeFile(filePath, fileBuffer);
    
    const mediaUrl = `${config.local.baseUrl}/${uniqueFileName}`;
    console.log(`[Local Adapter] File successfully saved locally. URL: ${mediaUrl}`);
    return mediaUrl;
  }
}

/**
 * Factory Pattern: StorageFactory
 */
export class StorageFactory {
  public static getAdapter(): StorageAdapter {
    const provider = config.storageProvider;

    if (
      provider === 'CLOUDINARY' &&
      config.cloudinary.cloudName &&
      config.cloudinary.apiKey &&
      config.cloudinary.apiSecret
    ) {
      console.log('[StorageFactory] Resolved CloudinaryStorageAdapter.');
      return new CloudinaryStorageAdapter();
    }

    console.log('[StorageFactory] Resolved LocalStorageAdapter fallback (Cloudinary credentials missing or provider set to LOCAL).');
    return new LocalStorageAdapter();
  }
}
