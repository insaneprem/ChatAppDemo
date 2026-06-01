/**
 * Hashes a plaintext password using bcrypt.
 */
export declare function hashPassword(password: string): Promise<string>;
/**
 * Compares a plaintext password with a bcrypt hash.
 */
export declare function comparePassword(password: string, hash: string): Promise<boolean>;
//# sourceMappingURL=hash.d.ts.map