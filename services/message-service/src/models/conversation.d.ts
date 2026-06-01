export interface IConversation {
    _id: string;
    type: 'DIRECT' | 'GROUP';
    name?: string;
    avatarUrl?: string;
    lastMessage?: {
        id: string;
        senderId: string;
        content: string;
        type: string;
        status: string;
        createdAt: Date;
        mediaUrl?: string;
    };
    unreadCounts: Map<string, number>;
    memberIds: string[];
    createdAt: Date;
    updatedAt: Date;
}
export declare const ConversationModel: import("mongoose").Model<IConversation, {}, {}, {}, import("mongoose").Document<unknown, {}, IConversation, {}, {}> & IConversation & Required<{
    _id: string;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=conversation.d.ts.map