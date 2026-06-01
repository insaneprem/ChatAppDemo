import { ServerUnaryCall, sendUnaryData } from '@grpc/grpc-js';
import { MessageStatus, MessageType } from '@chatly/shared';
interface SendMessageRequest {
    senderId: string;
    receiverId?: string;
    content: string;
    type: MessageType;
    replyToId?: string;
    mediaUrl?: string;
    conversationId?: string;
}
interface GetConversationsRequest {
    userId: string;
    limit: number;
    offset: number;
}
interface UpdateStatusRequest {
    messageId: string;
    status: MessageStatus;
    userId: string;
}
interface EditMessageRequest {
    messageId: string;
    senderId: string;
    newContent: string;
}
interface DeleteMessageRequest {
    messageId: string;
    senderId: string;
}
export declare const messageServiceHandlers: {
    sendMessage: (call: ServerUnaryCall<SendMessageRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    getMessages: (call: ServerUnaryCall<any, any>, callback: sendUnaryData<any>) => Promise<void>;
    getConversations: (call: ServerUnaryCall<GetConversationsRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    updateMessageStatus: (call: ServerUnaryCall<UpdateStatusRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    editMessage: (call: ServerUnaryCall<EditMessageRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    deleteMessage: (call: ServerUnaryCall<DeleteMessageRequest, any>, callback: sendUnaryData<any>) => Promise<void>;
    reactMessage: (call: ServerUnaryCall<any, any>, callback: sendUnaryData<any>) => Promise<void>;
};
export {};
//# sourceMappingURL=service.d.ts.map