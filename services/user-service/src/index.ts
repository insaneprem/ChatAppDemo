import * as grpc from '@grpc/grpc-js';
import { PROTO_PATHS, loadProto } from '@chatly/proto';
import { config } from './config';
import { pool } from './db';
import { initRedis, redisClient } from './redis';
import { userServiceHandlers } from './service';

async function main() {
  try {
    // 1. Initialize Redis Cache
    await initRedis();

    // 2. Load user protobuf definition
    const proto = loadProto(PROTO_PATHS.user) as any;
    if (!proto || !proto.chatly || !proto.chatly.user) {
      throw new Error('Failed to resolve user package in protobuf definitions');
    }
    const userPackage = proto.chatly.user;

    // 3. Create and configure gRPC Server
    const server = new grpc.Server();
    
    server.addService(userPackage.UserService.service, userServiceHandlers);

    const bindAddress = `0.0.0.0:${config.port}`;
    server.bindAsync(bindAddress, grpc.ServerCredentials.createInsecure(), (err, port) => {
      if (err) {
        console.error(`Failed to bind user service to port ${config.port}:`, err);
        process.exit(1);
      }
      
      console.log(`User Service is running on port ${port}`);
    });

    // 4. Handle graceful shutdown
    const gracefulShutdown = () => {
      console.log('Shutting down User Service gracefully...');
      
      server.tryShutdown(async (err) => {
        if (err) {
          console.error('Error during gRPC server shutdown:', err);
        }
        
        try {
          await pool.end();
          console.log('PostgreSQL connection pool closed.');
          
          if (redisClient.isOpen) {
            await redisClient.quit();
            console.log('Redis client closed.');
          }
          
          process.exit(0);
        } catch (shutdownErr) {
          console.error('Error during database/cache disconnection:', shutdownErr);
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', gracefulShutdown);
    process.on('SIGTERM', gracefulShutdown);

  } catch (error) {
    console.error('User Service failed to start:', error);
    process.exit(1);
  }
}

main();
