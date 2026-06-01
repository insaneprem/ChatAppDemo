import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  port: parseInt(process.env.MEDIA_SERVICE_PORT || '50057', 10),
  storageProvider: (process.env.STORAGE_PROVIDER || 'LOCAL').toUpperCase(),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  local: {
    uploadDir: process.env.UPLOAD_DIR || path.resolve(process.cwd(), 'public/uploads'),
    baseUrl: process.env.LOCAL_MEDIA_BASE_URL || 'http://localhost:50057/uploads',
  },
};
