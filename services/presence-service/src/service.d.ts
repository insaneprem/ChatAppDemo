import { ServerUnaryCall, sendUnaryData } from '@grpc/grpc-js';
interface SetOnlineRequest {
    userId: string;
    clientId: string;
}
interface SetOfflineRequest {
    userId: string;
    clientId: string;
}
interface GetPresenceRequest {
    userId: string;
}
interface GetBulkPresenceRequest {
    userIds: string[];
}
export declare const presenceServiceHandlers: {
    setOnline: (call: ServerUnaryCall<SetOnlineRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    setOffline: (call: ServerUnaryCall<SetOfflineRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    getPresence: (call: ServerUnaryCall<GetPresenceRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    getBulkPresence: (call: ServerUnaryCall<GetBulkPresenceRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
};
export {};
//# sourceMappingURL=service.d.ts.map