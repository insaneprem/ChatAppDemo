import { MessageStatus, MessageType } from '@chatly/shared';
export interface IReaction {
    userId: string;
    emoji: string;
    createdAt: Date;
}
export interface IMessage {
    _id: string;
    senderId: string;
    receiverId?: string;
    conversationId: string;
    content: string;
    type: MessageType;
    status: MessageStatus;
    replyToId?: string;
    mediaUrl?: string;
    reactions: IReaction[];
    createdAt: Date;
    updatedAt: Date;
}
export declare const MessageModel: import("mongoose").Model<IMessage, {}, {}, {}, import("mongoose").Document<unknown, {}, IMessage, {}, {}> & IMessage & Required<{
    _id: string;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=message.d.ts.map