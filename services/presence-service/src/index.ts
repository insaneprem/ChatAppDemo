import * as grpc from '@grpc/grpc-js';
import { PROTO_PATHS, loadProto } from '@chatly/proto';
import { config } from './config';
import { initRedis, redisClient } from './redis';
import { initKafka, disconnectKafka } from './kafka';
import { presenceServiceHandlers } from './service';

async function main() {
  try {
    // 1. Initialize Redis Cache
    await initRedis();

    // 2. Initialize Kafka Producer
    await initKafka();

    // 3. Load presence protobuf definition
    const proto = loadProto(PROTO_PATHS.presence) as any;
    if (!proto || !proto.chatly || !proto.chatly.presence) {
      throw new Error('Failed to resolve presence package in protobuf definitions');
    }
    const presencePackage = proto.chatly.presence;

    // 4. Create and configure gRPC Server
    const server = new grpc.Server();
    
    server.addService(presencePackage.PresenceService.service, presenceServiceHandlers);

    const bindAddress = `0.0.0.0:${config.port}`;
    server.bindAsync(bindAddress, grpc.ServerCredentials.createInsecure(), (err, port) => {
      if (err) {
        console.error(`Failed to bind presence service to port ${config.port}:`, err);
        process.exit(1);
      }
      
      console.log(`Presence Service is running on port ${port}`);
    });

    // 5. Handle graceful shutdown
    const gracefulShutdown = () => {
      console.log('Shutting down Presence Service gracefully...');
      
      server.tryShutdown(async (err) => {
        if (err) {
          console.error('Error during gRPC server shutdown:', err);
        }
        
        try {
          if (redisClient.isOpen) {
            await redisClient.quit();
            console.log('Presence: Redis client closed.');
          }
          await disconnectKafka();
          process.exit(0);
        } catch (shutdownErr) {
          console.error('Presence: Error during cache/event-stream disconnection:', shutdownErr);
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', gracefulShutdown);
    process.on('SIGTERM', gracefulShutdown);

  } catch (error) {
    console.error('Presence Service failed to start:', error);
    process.exit(1);
  }
}

main();
