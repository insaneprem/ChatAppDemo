"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.messageServiceHandlers = void 0;
const shared_1 = require("@chatly/shared");
const uuid_1 = require("uuid");
const message_1 = require("./models/message");
const conversation_1 = require("./models/conversation");
const kafka_1 = require("./kafka");
// Convert JavaScript Date to gRPC google.protobuf.Timestamp structure
function toProtoTimestamp(date) {
    const time = date.getTime();
    return {
        seconds: Math.floor(time / 1000),
        nanos: (time % 1000) * 1e6,
    };
}
function mapMessageToProto(msg) {
    const reactions = (msg.reactions || []).map((r) => ({
        userId: r.userId,
        emoji: r.emoji,
        createdAt: toProtoTimestamp(r.createdAt),
    }));
    return {
        id: msg.id || msg._id,
        senderId: msg.senderId,
        receiverId: msg.receiverId || '',
        conversationId: msg.conversationId,
        content: msg.content,
        type: msg.type,
        status: msg.status,
        replyToId: msg.replyToId || '',
        mediaUrl: msg.mediaUrl || '',
        reactions,
        createdAt: toProtoTimestamp(msg.createdAt),
        updatedAt: toProtoTimestamp(msg.updatedAt),
    };
}
exports.messageServiceHandlers = {
    sendMessage: async (call, callback) => {
        const { senderId, receiverId, content, type, replyToId, mediaUrl } = call.request;
        let { conversationId } = call.request;
        if (!senderId || !content) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Sender ID and content are required')));
        }
        try {
            // 1. Resolve conversationId for Direct Messages if not provided
            if (!conversationId) {
                if (!receiverId) {
                    throw new shared_1.BadRequestError('Receiver ID is required when conversation ID is omitted');
                }
                // Predictable sorted conversation ID for 1-on-1 direct messages
                const sortedIds = [senderId, receiverId].sort();
                conversationId = `${sortedIds[0]}_${sortedIds[1]}`;
            }
            const messageId = (0, uuid_1.v4)();
            const createdAt = new Date();
            const messageData = {
                _id: messageId,
                senderId,
                receiverId: receiverId || undefined,
                conversationId,
                content,
                type: type || shared_1.MessageType.TEXT,
                status: shared_1.MessageStatus.SENT,
                replyToId: replyToId || undefined,
                mediaUrl: mediaUrl || undefined,
                createdAt,
                updatedAt: createdAt,
            };
            // 2. Persist Message in MongoDB
            const message = await message_1.MessageModel.create(messageData);
            // 3. Resolve members list
            const memberIds = receiverId ? [senderId, receiverId] : [senderId]; // Standard DM resolves to both, groups already have predefined list
            // 4. Update Conversation lastMessage and increment unread counts
            const conversationUpdate = {
                type: receiverId ? 'DIRECT' : 'GROUP',
                memberIds,
                lastMessage: {
                    id: messageId,
                    senderId,
                    content,
                    type: type || shared_1.MessageType.TEXT,
                    status: shared_1.MessageStatus.SENT,
                    createdAt,
                    mediaUrl: mediaUrl || undefined,
                },
            };
            // Construct unread counts increment: increment for all members EXCEPT the sender
            const incFields = {};
            memberIds.forEach((memberId) => {
                if (memberId !== senderId) {
                    incFields[`unreadCounts.${memberId}`] = 1;
                }
            });
            await conversation_1.ConversationModel.findByIdAndUpdate(conversationId, {
                $set: conversationUpdate,
                $inc: incFields,
            }, { upsert: true, new: true });
            // 5. Emit Event to Event Stream (Kafka / Local bus)
            const protoMsg = mapMessageToProto(message);
            await (0, kafka_1.publishEvent)('MESSAGE_SENT', protoMsg);
            callback(null, { message: protoMsg });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    getMessages: async (call, callback) => {
        const { conversationId, limit = 50, offset = 0, query } = call.request;
        if (!conversationId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Conversation ID is required')));
        }
        try {
            const filter = { conversationId };
            // Apply MongoDB full-text search if query is provided
            if (query && query.trim() !== '') {
                filter.$text = { $search: query };
            }
            // Find messages sorted by creation descending, apply pagination
            const messages = await message_1.MessageModel.find(filter)
                .sort({ createdAt: -1 })
                .skip(offset)
                .limit(limit);
            // gRPC expects chronological order for chat rendering, so reverse array
            const mapped = messages.reverse().map(mapMessageToProto);
            callback(null, { messages: mapped });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    getConversations: async (call, callback) => {
        const { userId, limit = 20, offset = 0 } = call.request;
        if (!userId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('User ID is required')));
        }
        try {
            // Find conversations where user is a participant
            const conversations = await conversation_1.ConversationModel.find({ memberIds: userId })
                .sort({ updatedAt: -1 })
                .skip(offset)
                .limit(limit);
            const mapped = conversations.map((conv) => {
                const unreadCount = conv.unreadCounts.get(userId) || 0;
                return {
                    id: conv.id || conv._id,
                    type: conv.type,
                    name: conv.name || '',
                    avatarUrl: conv.avatarUrl || '',
                    lastMessage: conv.lastMessage ? {
                        id: conv.lastMessage.id,
                        senderId: conv.lastMessage.senderId,
                        content: conv.lastMessage.content,
                        type: conv.lastMessage.type,
                        status: conv.lastMessage.status,
                        mediaUrl: conv.lastMessage.mediaUrl || '',
                        createdAt: toProtoTimestamp(conv.lastMessage.createdAt),
                    } : undefined,
                    unreadCount,
                    updatedAt: toProtoTimestamp(conv.updatedAt),
                };
            });
            callback(null, { conversations: mapped });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    updateMessageStatus: async (call, callback) => {
        const { messageId, status, userId } = call.request;
        if (!messageId || !status || !userId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Message ID, status, and User ID are required')));
        }
        try {
            // 1. Update message status in MongoDB
            const message = await message_1.MessageModel.findByIdAndUpdate(messageId, { $set: { status } }, { new: true });
            if (!message) {
                throw new shared_1.NotFoundError('Message not found');
            }
            // 2. If status is READ, reset the unread count for this user in the conversation
            if (status === shared_1.MessageStatus.READ) {
                await conversation_1.ConversationModel.findByIdAndUpdate(message.conversationId, {
                    $set: { [`unreadCounts.${userId}`]: 0 },
                });
            }
            // 3. Update the conversation lastMessage status if this was the last message
            const conversation = await conversation_1.ConversationModel.findById(message.conversationId);
            if (conversation && conversation.lastMessage && conversation.lastMessage.id === messageId) {
                conversation.lastMessage.status = status;
                await conversation.save();
            }
            // 4. Publish Event (e.g. MESSAGE_READ)
            await (0, kafka_1.publishEvent)(`MESSAGE_${status}`, {
                messageId,
                conversationId: message.conversationId,
                status,
                userId,
            });
            callback(null, { success: true });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    editMessage: async (call, callback) => {
        const { messageId, senderId, newContent } = call.request;
        if (!messageId || !senderId || !newContent) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Message ID, Sender ID, and new content are required')));
        }
        try {
            const message = await message_1.MessageModel.findById(messageId);
            if (!message) {
                throw new shared_1.NotFoundError('Message not found');
            }
            if (message.senderId !== senderId) {
                throw new shared_1.ForbiddenError('Only the sender can edit this message');
            }
            message.content = newContent;
            message.updatedAt = new Date();
            await message.save();
            // Update conversation lastMessage if applicable
            const conversation = await conversation_1.ConversationModel.findById(message.conversationId);
            if (conversation && conversation.lastMessage && conversation.lastMessage.id === messageId) {
                conversation.lastMessage.content = newContent;
                await conversation.save();
            }
            const protoMsg = mapMessageToProto(message);
            await (0, kafka_1.publishEvent)('MESSAGE_EDITED', protoMsg);
            callback(null, { message: protoMsg });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    deleteMessage: async (call, callback) => {
        const { messageId, senderId } = call.request;
        if (!messageId || !senderId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Message ID and Sender ID are required')));
        }
        try {
            const message = await message_1.MessageModel.findById(messageId);
            if (!message) {
                throw new shared_1.NotFoundError('Message not found');
            }
            if (message.senderId !== senderId) {
                throw new shared_1.ForbiddenError('Only the sender can delete this message');
            }
            // Implement soft delete: update content and set state to keep database referential integrity
            const deleteNotice = 'This message was deleted';
            message.content = deleteNotice;
            message.updatedAt = new Date();
            await message.save();
            // Update conversation lastMessage if applicable
            const conversation = await conversation_1.ConversationModel.findById(message.conversationId);
            if (conversation && conversation.lastMessage && conversation.lastMessage.id === messageId) {
                conversation.lastMessage.content = deleteNotice;
                await conversation.save();
            }
            const protoMsg = mapMessageToProto(message);
            await (0, kafka_1.publishEvent)('MESSAGE_DELETED', {
                messageId,
                conversationId: message.conversationId,
                senderId,
            });
            callback(null, { message: protoMsg });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    reactMessage: async (call, callback) => {
        const { messageId, userId, emoji, action } = call.request;
        if (!messageId || !userId || !action) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Message ID, User ID, and action are required')));
        }
        try {
            const message = await message_1.MessageModel.findById(messageId);
            if (!message) {
                throw new shared_1.NotFoundError('Message not found');
            }
            let updatedMessage;
            if (action === 'ADD') {
                if (!emoji) {
                    throw new shared_1.BadRequestError('Emoji is required when adding a reaction');
                }
                // Pull existing reaction first to avoid duplicates
                await message_1.MessageModel.findByIdAndUpdate(messageId, {
                    $pull: { reactions: { userId } }
                });
                // Push new reaction
                updatedMessage = await message_1.MessageModel.findByIdAndUpdate(messageId, {
                    $push: { reactions: { userId, emoji, createdAt: new Date() } }
                }, { new: true });
            }
            else if (action === 'REMOVE') {
                // Pull reaction
                updatedMessage = await message_1.MessageModel.findByIdAndUpdate(messageId, {
                    $pull: { reactions: { userId } }
                }, { new: true });
            }
            else {
                throw new shared_1.BadRequestError('Invalid action. Must be ADD or REMOVE');
            }
            if (!updatedMessage) {
                throw new shared_1.NotFoundError('Message failed to update');
            }
            const protoMsg = mapMessageToProto(updatedMessage);
            // Publish event
            await (0, kafka_1.publishEvent)('MESSAGE_REACTED', {
                messageId,
                conversationId: updatedMessage.conversationId,
                userId,
                emoji,
                action,
            });
            callback(null, { message: protoMsg });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
};
