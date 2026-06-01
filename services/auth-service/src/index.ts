import * as grpc from '@grpc/grpc-js';
import { PROTO_PATHS, loadProto } from '@chatly/proto';
import { config } from './config';
import { initDb, pool } from './db';
import { authServiceHandlers } from './service';

async function main() {
  try {
    // 1. Initialize database tables
    await initDb();

    // 2. Load auth protobuf definition
    const proto = loadProto(PROTO_PATHS.auth) as any;
    if (!proto || !proto.chatly || !proto.chatly.auth) {
      throw new Error('Failed to resolve auth package in protobuf definitions');
    }
    const authPackage = proto.chatly.auth;

    // 3. Create and configure gRPC Server
    const server = new grpc.Server();
    
    server.addService(authPackage.AuthService.service, authServiceHandlers);

    const bindAddress = `0.0.0.0:${config.port}`;
    server.bindAsync(bindAddress, grpc.ServerCredentials.createInsecure(), (err, port) => {
      if (err) {
        console.error(`Failed to bind auth service to port ${config.port}:`, err);
        process.exit(1);
      }
      
      console.log(`Auth Service is running on port ${port}`);
    });

    // 4. Handle graceful shutdown
    const gracefulShutdown = () => {
      console.log('Shutting down Auth Service gracefully...');
      
      server.tryShutdown(async (err) => {
        if (err) {
          console.error('Error during gRPC server shutdown:', err);
        }
        
        try {
          await pool.end();
          console.log('PostgreSQL connection pool closed.');
          process.exit(0);
        } catch (dbErr) {
          console.error('Error closing database pool:', dbErr);
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', gracefulShutdown);
    process.on('SIGTERM', gracefulShutdown);

  } catch (error) {
    console.error('Auth Service failed to start:', error);
    process.exit(1);
  }
}

main();
