import { ServerUnaryCall, sendUnaryData } from '@grpc/grpc-js';
interface CreateGroupRequest {
    name: string;
    creatorId: string;
    memberIds: string[];
    avatarUrl?: string;
    description?: string;
}
interface UpdateGroupRequest {
    groupId: string;
    userId: string;
    name?: string;
    avatarUrl?: string;
    description?: string;
}
interface MemberRequest {
    groupId: string;
    adminId: string;
    memberId: string;
}
interface LeaveGroupRequest {
    groupId: string;
    memberId: string;
}
interface GetGroupRequest {
    groupId: string;
    userId: string;
}
export declare const chatServiceHandlers: {
    createGroup: (call: ServerUnaryCall<CreateGroupRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    updateGroup: (call: ServerUnaryCall<UpdateGroupRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    addMember: (call: ServerUnaryCall<MemberRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    removeMember: (call: ServerUnaryCall<MemberRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    leaveGroup: (call: ServerUnaryCall<LeaveGroupRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    getGroup: (call: ServerUnaryCall<GetGroupRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
};
export {};
//# sourceMappingURL=service.d.ts.map