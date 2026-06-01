"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorageFactory = exports.LocalStorageAdapter = exports.CloudinaryStorageAdapter = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const cloudinary_1 = require("cloudinary");
const config_1 = require("../config");
/**
 * Concrete Adapter: Cloudinary Cloud Storage
 */
class CloudinaryStorageAdapter {
    constructor() {
        cloudinary_1.v2.config({
            cloud_name: config_1.config.cloudinary.cloudName,
            api_key: config_1.config.cloudinary.apiKey,
            api_secret: config_1.config.cloudinary.apiSecret,
        });
    }
    async upload(fileBuffer, fileName, mimeType) {
        return new Promise((resolve, reject) => {
            console.log(`[Cloudinary Adapter] Initializing streaming upload for ${fileName}...`);
            const uploadStream = cloudinary_1.v2.uploader.upload_stream({
                resource_type: 'auto',
                public_id: path.parse(fileName).name,
                folder: 'chatly_media',
            }, (error, result) => {
                if (error) {
                    console.error('[Cloudinary Adapter] Upload failed:', error);
                    return reject(new Error(`Cloudinary upload failed: ${error.message}`));
                }
                if (!result || !result.secure_url) {
                    return reject(new Error('Cloudinary secure url not resolved in payload'));
                }
                console.log(`[Cloudinary Adapter] Upload successful: ${result.secure_url}`);
                resolve(result.secure_url);
            });
            uploadStream.end(fileBuffer);
        });
    }
}
exports.CloudinaryStorageAdapter = CloudinaryStorageAdapter;
/**
 * Concrete Adapter: Local Filesystem Storage (Fallback)
 */
class LocalStorageAdapter {
    constructor() {
        // Ensure upload directory exists
        if (!fs.existsSync(config_1.config.local.uploadDir)) {
            fs.mkdirSync(config_1.config.local.uploadDir, { recursive: true });
            console.log(`[Local Adapter] Created upload directory at: ${config_1.config.local.uploadDir}`);
        }
    }
    async upload(fileBuffer, fileName, mimeType) {
        console.log(`[Local Adapter] Storing ${fileName} on filesystem...`);
        // Generate a unique filename to avoid overwrites
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        const ext = path.extname(fileName);
        const uniqueFileName = `${path.basename(fileName, ext)}-${uniqueSuffix}${ext}`;
        const filePath = path.join(config_1.config.local.uploadDir, uniqueFileName);
        await fs.promises.writeFile(filePath, fileBuffer);
        const mediaUrl = `${config_1.config.local.baseUrl}/${uniqueFileName}`;
        console.log(`[Local Adapter] File successfully saved locally. URL: ${mediaUrl}`);
        return mediaUrl;
    }
}
exports.LocalStorageAdapter = LocalStorageAdapter;
/**
 * Factory Pattern: StorageFactory
 */
class StorageFactory {
    static getAdapter() {
        const provider = config_1.config.storageProvider;
        if (provider === 'CLOUDINARY' &&
            config_1.config.cloudinary.cloudName &&
            config_1.config.cloudinary.apiKey &&
            config_1.config.cloudinary.apiSecret) {
            console.log('[StorageFactory] Resolved CloudinaryStorageAdapter.');
            return new CloudinaryStorageAdapter();
        }
        console.log('[StorageFactory] Resolved LocalStorageAdapter fallback (Cloudinary credentials missing or provider set to LOCAL).');
        return new LocalStorageAdapter();
    }
}
exports.StorageFactory = StorageFactory;
