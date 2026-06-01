import { ServerUnaryCall, sendUnaryData } from '@grpc/grpc-js';
interface RegisterRequest {
    phone: string;
    password?: string;
    displayName: string;
}
interface LoginRequest {
    phone: string;
    password?: string;
}
interface GoogleAuthRequest {
    code: string;
}
interface ValidateTokenRequest {
    token: string;
}
interface RefreshTokenRequest {
    refreshToken: string;
}
export declare const authServiceHandlers: {
    register: (call: ServerUnaryCall<RegisterRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    login: (call: ServerUnaryCall<LoginRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    googleAuth: (call: ServerUnaryCall<GoogleAuthRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    validateToken: (call: ServerUnaryCall<ValidateTokenRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    refreshToken: (call: ServerUnaryCall<RefreshTokenRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
};
export {};
//# sourceMappingURL=service.d.ts.map