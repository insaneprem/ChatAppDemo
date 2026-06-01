interface TokenPayload {
    userId: string;
    phone: string;
    email?: string;
}
/**
 * Generates a JWT access token for a user.
 */
export declare function generateAccessToken(payload: TokenPayload): string;
/**
 * Generates a JWT refresh token for a user.
 */
export declare function generateRefreshToken(payload: TokenPayload): string;
/**
 * Verifies a JWT access token.
 */
export declare function verifyAccessToken(token: string): TokenPayload;
/**
 * Verifies a JWT refresh token.
 */
export declare function verifyRefreshToken(token: string): TokenPayload;
export {};
//# sourceMappingURL=jwt.d.ts.map