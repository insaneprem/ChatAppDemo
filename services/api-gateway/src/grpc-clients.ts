import * as grpc from '@grpc/grpc-js';
import { PROTO_PATHS, loadProto } from '@chatly/proto';
import { config } from './config';

// Load proto definitions dynamically
const authProto = (loadProto(PROTO_PATHS.auth) as any).chatly.auth;
const userProto = (loadProto(PROTO_PATHS.user) as any).chatly.user;
const messageProto = (loadProto(PROTO_PATHS.message) as any).chatly.message;
const presenceProto = (loadProto(PROTO_PATHS.presence) as any).chatly.presence;

// Export instantiated gRPC clients connecting to their respective ports
export const authClient = new authProto.AuthService(
  config.services.auth,
  grpc.credentials.createInsecure()
);

export const userClient = new userProto.UserService(
  config.services.user,
  grpc.credentials.createInsecure()
);

export const messageClient = new messageProto.MessageService(
  config.services.message,
  grpc.credentials.createInsecure()
);

export const presenceClient = new presenceProto.PresenceService(
  config.services.presence,
  grpc.credentials.createInsecure()
);

// Load chat.proto for group management
const chatProto = (loadProto(PROTO_PATHS.chat) as any).chatly.chat;

export const chatClient = new chatProto.ChatService(
  config.services.chat,
  grpc.credentials.createInsecure()
);
