import { Schema, model } from 'mongoose';
import { MessageStatus, MessageType } from '@chatly/shared';

export interface IReaction {
  userId: string;
  emoji: string;
  createdAt: Date;
}

export interface IMessage {
  _id: string; // Declare custom string UUID as _id
  senderId: string;
  receiverId?: string;
  conversationId: string;
  content: string;
  type: MessageType;
  status: MessageStatus;
  replyToId?: string;
  mediaUrl?: string;
  reactions: IReaction[]; // List of active reactions
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    _id: { type: String, required: true },
    senderId: { type: String, required: true, index: true },
    receiverId: { type: String, index: true },
    conversationId: { type: String, required: true, index: true },
    content: { type: String, required: true },
    type: {
      type: String,
      enum: Object.values(MessageType),
      default: MessageType.TEXT,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(MessageStatus),
      default: MessageStatus.SENT,
      required: true,
    },
    replyToId: { type: String },
    mediaUrl: { type: String },
    reactions: {
      type: [
        {
          userId: { type: String, required: true },
          emoji: { type: String, required: true },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    _id: false,
  }
);

messageSchema.index({ content: 'text' });

// Virtual for ID mapping to gRPC
messageSchema.virtual('id').get(function () {
  return this._id;
});

messageSchema.set('toJSON', { virtuals: true });
messageSchema.set('toObject', { virtuals: true });

export const MessageModel = model<IMessage>('Message', messageSchema);
