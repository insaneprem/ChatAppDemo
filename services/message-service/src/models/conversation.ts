import { Schema, model } from 'mongoose';

export interface IConversation {
  _id: string; // Declare custom sorted DM ID or group ID as _id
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

const conversationSchema = new Schema<IConversation>(
  {
    _id: { type: String, required: true },
    type: { type: String, enum: ['DIRECT', 'GROUP'], required: true },
    name: { type: String },
    avatarUrl: { type: String },
    lastMessage: {
      type: {
        id: { type: String, required: true },
        senderId: { type: String, required: true },
        content: { type: String, required: true },
        type: { type: String, required: true },
        status: { type: String, required: true },
        createdAt: { type: Date, required: true },
        mediaUrl: { type: String },
      },
      required: false,
    },
    unreadCounts: {
      type: Map,
      of: Number,
      default: new Map(),
    },
    memberIds: {
      type: [String],
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    _id: false,
  }
);

// Virtual for ID mapping to gRPC
conversationSchema.virtual('id').get(function () {
  return this._id;
});

conversationSchema.set('toJSON', { virtuals: true });
conversationSchema.set('toObject', { virtuals: true });

export const ConversationModel = model<IConversation>('Conversation', conversationSchema);
