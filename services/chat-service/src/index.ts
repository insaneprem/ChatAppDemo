import * as grpc from '@grpc/grpc-js';
import { PROTO_PATHS, loadProto } from '@chatly/proto';
import { config } from './config';
import { connectMongo, disconnectMongo } from './db';
import { initKafka, disconnectKafka } from './kafka';
import { chatServiceHandlers } from './service';

async function main() {
  try {
    // 1. Initialize MongoDB
    await connectMongo();

    // 2. Initialize Kafka Producer
    await initKafka();

    // 3. Load chat protobuf definition
    const proto = loadProto(PROTO_PATHS.chat) as any;
    if (!proto || !proto.chatly || !proto.chatly.chat) {
      throw new Error('Failed to resolve chat package in protobuf definitions');
    }
    const chatPackage = proto.chatly.chat;

    // 4. Create and configure gRPC Server
    const server = new grpc.Server();
    
    server.addService(chatPackage.ChatService.service, chatServiceHandlers);

    const bindAddress = `0.0.0.0:${config.port}`;
    server.bindAsync(bindAddress, grpc.ServerCredentials.createInsecure(), (err, port) => {
      if (err) {
        console.error(`Failed to bind chat service to port ${config.port}:`, err);
        process.exit(1);
      }
      
      console.log(`Chat (Group) Service is running on port ${port}`);
    });

    // 5. Handle graceful shutdown
    const gracefulShutdown = () => {
      console.log('Shutting down Chat Service gracefully...');
      
      server.tryShutdown(async (err) => {
        if (err) {
          console.error('Error during gRPC server shutdown:', err);
        }
        
        try {
          await disconnectMongo();
          await disconnectKafka();
          process.exit(0);
        } catch (shutdownErr) {
          console.error('Error during database/event-stream disconnection:', shutdownErr);
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', gracefulShutdown);
    process.on('SIGTERM', gracefulShutdown);

  } catch (error) {
    console.error('Chat Service failed to start:', error);
    process.exit(1);
  }
}

main();
