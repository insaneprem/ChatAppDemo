import * as path from 'path';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';

export const PROTO_DIR = path.resolve(__dirname, '../protos');

export const PROTO_PATHS = {
  auth: path.join(PROTO_DIR, 'auth.proto'),
  user: path.join(PROTO_DIR, 'user.proto'),
  message: path.join(PROTO_DIR, 'message.proto'),
  chat: path.join(PROTO_DIR, 'chat.proto'),
  presence: path.join(PROTO_DIR, 'presence.proto'),
};

export function loadProto(protoPath: string): grpc.GrpcObject {
  const packageDefinition = protoLoader.loadSync(protoPath, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  });
  return grpc.loadPackageDefinition(packageDefinition);
}
