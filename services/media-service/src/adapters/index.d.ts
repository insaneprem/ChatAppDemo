export interface StorageAdapter {
    upload(fileBuffer: Buffer, fileName: string, mimeType: string): Promise<string>;
}
/**
 * Concrete Adapter: Cloudinary Cloud Storage
 */
export declare class CloudinaryStorageAdapter implements StorageAdapter {
    constructor();
    upload(fileBuffer: Buffer, fileName: string, mimeType: string): Promise<string>;
}
/**
 * Concrete Adapter: Local Filesystem Storage (Fallback)
 */
export declare class LocalStorageAdapter implements StorageAdapter {
    constructor();
    upload(fileBuffer: Buffer, fileName: string, mimeType: string): Promise<string>;
}
/**
 * Factory Pattern: StorageFactory
 */
export declare class StorageFactory {
    static getAdapter(): StorageAdapter;
}
//# sourceMappingURL=index.d.ts.map