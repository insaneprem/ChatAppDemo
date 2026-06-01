import { ServerUnaryCall, sendUnaryData } from '@grpc/grpc-js';
interface GetProfileRequest {
    userId: string;
}
interface UpdateProfileRequest {
    userId: string;
    displayName?: string;
    avatarUrl?: string;
    bio?: string;
}
interface SearchUsersRequest {
    query: string;
}
interface ContactRequest {
    userId: string;
    contactId: string;
}
interface GetContactsRequest {
    userId: string;
}
export declare const userServiceHandlers: {
    getProfile: (call: ServerUnaryCall<GetProfileRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    updateProfile: (call: ServerUnaryCall<UpdateProfileRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    searchUsers: (call: ServerUnaryCall<SearchUsersRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    addContact: (call: ServerUnaryCall<ContactRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    blockContact: (call: ServerUnaryCall<ContactRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    unblockContact: (call: ServerUnaryCall<ContactRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    getContacts: (call: ServerUnaryCall<GetContactsRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
};
export {};
//# sourceMappingURL=service.d.ts.map