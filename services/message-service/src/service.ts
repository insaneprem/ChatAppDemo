import { ServerUnaryCall, sendUnaryData } from '@grpc/grpc-js';
import { GrpcError, BadRequestError, NotFoundError, ForbiddenError, MessageStatus, MessageType } from '@chatly/shared';
import { v4 as uuidv4 } from 'uuid';
import { MessageModel } from './models/message';
import { ConversationModel } from './models/conversation';
import { publishEvent } from './kafka';

interface SendMessageRequest {
  senderId: string;
  receiverId?: string;
  content: string;
  type: MessageType;
  replyToId?: string;
  mediaUrl?: string;
  conversationId?: string;
}

interface GetMessagesRequest {
  conversationId: string;
  limit: number;
  offset: number;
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

// Convert JavaScript Date to gRPC google.protobuf.Timestamp structure
function toProtoTimestamp(date: Date) {
  const time = date.getTime();
  return {
    seconds: Math.floor(time / 1000),
    nanos: (time % 1000) * 1e6,
  };
}

function mapMessageToProto(msg: any) {
  const reactions = (msg.reactions || []).map((r: any) => ({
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

export const messageServiceHandlers = {
  sendMessage: async (call: ServerUnaryCall<SendMessageRequest, any>, callback: sendUnaryData<any>) => {
    const { senderId, receiverId, content, type, replyToId, mediaUrl } = call.request;
    let { conversationId } = call.request;

    if (!senderId || !content) {
      return callback(GrpcError.fromError(new BadRequestError('Sender ID and content are required')));
    }

    try {
      // 1. Resolve conversationId for Direct Messages if not provided
      if (!conversationId) {
        if (!receiverId) {
          throw new BadRequestError('Receiver ID is required when conversation ID is omitted');
        }
        // Predictable sorted conversation ID for 1-on-1 direct messages
        const sortedIds = [senderId, receiverId].sort();
        conversationId = `${sortedIds[0]}_${sortedIds[1]}`;
      }

      const messageId = uuidv4();
      const createdAt = new Date();

      const messageData = {
        _id: messageId,
        senderId,
        receiverId: receiverId || undefined,
        conversationId,
        content,
        type: type || MessageType.TEXT,
        status: MessageStatus.SENT,
        replyToId: replyToId || undefined,
        mediaUrl: mediaUrl || undefined,
        createdAt,
        updatedAt: createdAt,
      };

      // 2. Persist Message in MongoDB
      const message = await MessageModel.create(messageData);

      // 3. Resolve members list
      const memberIds = receiverId ? [senderId, receiverId] : [senderId]; // Standard DM resolves to both, groups already have predefined list

      // 4. Update Conversation lastMessage and increment unread counts
      const conversationUpdate: any = {
        type: receiverId ? 'DIRECT' : 'GROUP',
        memberIds,
        lastMessage: {
          id: messageId,
          senderId,
          content,
          type: type || MessageType.TEXT,
          status: MessageStatus.SENT,
          createdAt,
          mediaUrl: mediaUrl || undefined,
        },
      };

      // Construct unread counts increment: increment for all members EXCEPT the sender
      const incFields: any = {};
      memberIds.forEach((memberId) => {
        if (memberId !== senderId) {
          incFields[`unreadCounts.${memberId}`] = 1;
        }
      });

      await ConversationModel.findByIdAndUpdate(
        conversationId,
        {
          $set: conversationUpdate,
          $inc: incFields,
        },
        { upsert: true, new: true }
      );

      // 5. Emit Event to Event Stream (Kafka / Local bus)
      const protoMsg = mapMessageToProto(message);
      await publishEvent('MESSAGE_SENT', protoMsg);

      callback(null, { message: protoMsg });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  getMessages: async (call: ServerUnaryCall<any, any>, callback: sendUnaryData<any>) => {
    const { conversationId, limit = 50, offset = 0, query } = call.request;

    if (!conversationId) {
      return callback(GrpcError.fromError(new BadRequestError('Conversation ID is required')));
    }

    try {
      const filter: any = { conversationId };

      // Apply MongoDB full-text search if query is provided
      if (query && query.trim() !== '') {
        filter.$text = { $search: query };
      }

      // Find messages sorted by creation descending, apply pagination
      const messages = await MessageModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit);

      // gRPC expects chronological order for chat rendering, so reverse array
      const mapped = messages.reverse().map(mapMessageToProto);
      callback(null, { messages: mapped });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  getConversations: async (call: ServerUnaryCall<GetConversationsRequest, any>, callback: sendUnaryData<any>) => {
    const { userId, limit = 20, offset = 0 } = call.request;

    if (!userId) {
      return callback(GrpcError.fromError(new BadRequestError('User ID is required')));
    }

    try {
      // Find conversations where user is a participant
      const conversations = await ConversationModel.find({ memberIds: userId })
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
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  updateMessageStatus: async (call: ServerUnaryCall<UpdateStatusRequest, any>, callback: sendUnaryData<any>) => {
    const { messageId, status, userId } = call.request;

    if (!messageId || !status || !userId) {
      return callback(GrpcError.fromError(new BadRequestError('Message ID, status, and User ID are required')));
    }

    try {
      // 1. Update message status in MongoDB
      const message = await MessageModel.findByIdAndUpdate(
        messageId,
        { $set: { status } },
        { new: true }
      );

      if (!message) {
        throw new NotFoundError('Message not found');
      }

      // 2. If status is READ, reset the unread count for this user in the conversation
      if (status === MessageStatus.READ) {
        await ConversationModel.findByIdAndUpdate(message.conversationId, {
          $set: { [`unreadCounts.${userId}`]: 0 },
        });
      }

      // 3. Update the conversation lastMessage status if this was the last message
      const conversation = await ConversationModel.findById(message.conversationId);
      if (conversation && conversation.lastMessage && conversation.lastMessage.id === messageId) {
        conversation.lastMessage.status = status;
        await conversation.save();
      }

      // 4. Publish Event (e.g. MESSAGE_READ)
      await publishEvent(`MESSAGE_${status}`, {
        messageId,
        conversationId: message.conversationId,
        status,
        userId,
      });

      callback(null, { success: true });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  editMessage: async (call: ServerUnaryCall<EditMessageRequest, any>, callback: sendUnaryData<any>) => {
    const { messageId, senderId, newContent } = call.request;

    if (!messageId || !senderId || !newContent) {
      return callback(GrpcError.fromError(new BadRequestError('Message ID, Sender ID, and new content are required')));
    }

    try {
      const message = await MessageModel.findById(messageId);
      if (!message) {
        throw new NotFoundError('Message not found');
      }

      if (message.senderId !== senderId) {
        throw new ForbiddenError('Only the sender can edit this message');
      }

      message.content = newContent;
      message.updatedAt = new Date();
      await message.save();

      // Update conversation lastMessage if applicable
      const conversation = await ConversationModel.findById(message.conversationId);
      if (conversation && conversation.lastMessage && conversation.lastMessage.id === messageId) {
        conversation.lastMessage.content = newContent;
        await conversation.save();
      }

      const protoMsg = mapMessageToProto(message);
      await publishEvent('MESSAGE_EDITED', protoMsg);

      callback(null, { message: protoMsg });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  deleteMessage: async (call: ServerUnaryCall<DeleteMessageRequest, any>, callback: sendUnaryData<any>) => {
    const { messageId, senderId } = call.request;

    if (!messageId || !senderId) {
      return callback(GrpcError.fromError(new BadRequestError('Message ID and Sender ID are required')));
    }

    try {
      const message = await MessageModel.findById(messageId);
      if (!message) {
        throw new NotFoundError('Message not found');
      }

      if (message.senderId !== senderId) {
        throw new ForbiddenError('Only the sender can delete this message');
      }

      // Implement soft delete: update content and set state to keep database referential integrity
      const deleteNotice = 'This message was deleted';
      message.content = deleteNotice;
      message.updatedAt = new Date();
      await message.save();

      // Update conversation lastMessage if applicable
      const conversation = await ConversationModel.findById(message.conversationId);
      if (conversation && conversation.lastMessage && conversation.lastMessage.id === messageId) {
        conversation.lastMessage.content = deleteNotice;
        await conversation.save();
      }

      const protoMsg = mapMessageToProto(message);
      await publishEvent('MESSAGE_DELETED', {
        messageId,
        conversationId: message.conversationId,
        senderId,
      });

      callback(null, { message: protoMsg });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  reactMessage: async (call: ServerUnaryCall<any, any>, callback: sendUnaryData<any>) => {
    const { messageId, userId, emoji, action } = call.request;

    if (!messageId || !userId || !action) {
      return callback(GrpcError.fromError(new BadRequestError('Message ID, User ID, and action are required')));
    }

    try {
      const message = await MessageModel.findById(messageId);
      if (!message) {
        throw new NotFoundError('Message not found');
      }

      let updatedMessage;

      if (action === 'ADD') {
        if (!emoji) {
          throw new BadRequestError('Emoji is required when adding a reaction');
        }

        // Pull existing reaction first to avoid duplicates
        await MessageModel.findByIdAndUpdate(messageId, {
          $pull: { reactions: { userId } }
        });

        // Push new reaction
        updatedMessage = await MessageModel.findByIdAndUpdate(
          messageId,
          {
            $push: { reactions: { userId, emoji, createdAt: new Date() } }
          },
          { new: true }
        );
      } else if (action === 'REMOVE') {
        // Pull reaction
        updatedMessage = await MessageModel.findByIdAndUpdate(
          messageId,
          {
            $pull: { reactions: { userId } }
          },
          { new: true }
        );
      } else {
        throw new BadRequestError('Invalid action. Must be ADD or REMOVE');
      }

      if (!updatedMessage) {
        throw new NotFoundError('Message failed to update');
      }

      const protoMsg = mapMessageToProto(updatedMessage);
      
      // Publish event
      await publishEvent('MESSAGE_REACTED', {
        messageId,
        conversationId: updatedMessage.conversationId,
        userId,
        emoji,
        action,
      });

      callback(null, { message: protoMsg });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },
};
