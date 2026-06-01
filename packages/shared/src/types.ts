export enum MessageEvent {
  MESSAGE_SENT = 'MESSAGE_SENT',
  MESSAGE_DELIVERED = 'MESSAGE_DELIVERED',
  MESSAGE_READ = 'MESSAGE_READ',
  MESSAGE_EDITED = 'MESSAGE_EDITED',
  MESSAGE_DELETED = 'MESSAGE_DELETED',
  MESSAGE_REACTED = 'MESSAGE_REACTED',
  PRESENCE_CHANGED = 'PRESENCE_CHANGED',
  TYPING_STARTED = 'TYPING_STARTED',
  TYPING_STOPPED = 'TYPING_STOPPED',
  GROUP_CREATED = 'GROUP_CREATED',
  GROUP_UPDATED = 'GROUP_UPDATED',
  GROUP_MEMBER_ADDED = 'GROUP_MEMBER_ADDED',
  GROUP_MEMBER_REMOVED = 'GROUP_MEMBER_REMOVED',
  GROUP_MEMBER_LEFT = 'GROUP_MEMBER_LEFT',
}

export enum MessageStatus {
  SENT = 'SENT',
  DELIVERED = 'DELIVERED',
  READ = 'READ',
}

export enum MessageType {
  TEXT = 'TEXT',
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  AUDIO = 'AUDIO',
  FILE = 'FILE',
}

export interface IUser {
  id: string;
  phone: string;
  email?: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IMessage {
  id: string;
  senderId: string;
  receiverId?: string; // Direct message receiver
  conversationId: string;
  content: string;
  type: MessageType;
  status: MessageStatus;
  createdAt: Date;
  updatedAt: Date;
  replyToId?: string;
  mediaUrl?: string;
}

export interface IConversation {
  id: string;
  type: 'DIRECT' | 'GROUP';
  name?: string;
  avatarUrl?: string;
  lastMessage?: IMessage;
  unreadCount?: number;
  updatedAt: Date;
}

export interface IGroup {
  id: string;
  name: string;
  description?: string;
  avatarUrl?: string;
  creatorId: string;
  adminIds: string[];
  memberIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IContact {
  userId: string;
  contactId: string;
  status: 'ACTIVE' | 'BLOCKED';
  createdAt: Date;
}

export interface IPresence {
  userId: string;
  online: boolean;
  lastSeen: Date;
  clientIds: string[];
}

export interface IPagination {
  limit?: number;
  offset?: number;
}

export interface IPaginatedResponse<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}
