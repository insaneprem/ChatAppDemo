import * as http from 'http';
import express, { Request, Response } from 'express';
import cors from 'cors';
import { config } from './config';
import { authRoutes } from './routes/auth';
import { userRoutes } from './routes/user';
import { messageRoutes } from './routes/message';
import { groupRoutes } from './routes/group';
import { initWebSocketServer } from './websockets';
import { initEventConsumer, disconnectConsumer } from './kafka-consumer';

async function main() {
  try {
    const app = express();
    const server = http.createServer(app);

    // 1. Configure standard global middlewares
    app.use(cors());
    app.use(express.json());

    // 2. Health check route
    app.get('/health', (req: Request, res: Response) => {
      res.status(200).json({ status: 'healthy', timestamp: new Date().toISOString() });
    });

    // 3. Mount REST endpoints translating to gRPC
    app.use('/api/auth', authRoutes);
    app.use('/api/users', userRoutes);
    app.use('/api/messages', messageRoutes);
    app.use('/api/groups', groupRoutes);

    // 4. Initialize WebSocket server for real-time channels
    initWebSocketServer(server);

    // 5. Connect background event subscription pipeline (Kafka or Redis Pub/Sub)
    await initEventConsumer();

    // 6. Start HTTP server
    server.listen(config.port, '0.0.0.0', () => {
      console.log(`API Gateway is running on http://0.0.0.0:${config.port}`);
      console.log(`WebSocket Server is listening on ws://0.0.0.0:${config.port}`);
    });

    // 7. Handle graceful shutdown
    const gracefulShutdown = () => {
      console.log('Shutting down API Gateway gracefully...');
      
      server.close(async () => {
        console.log('HTTP and WebSocket servers closed.');
        try {
          await disconnectConsumer();
          process.exit(0);
        } catch (err) {
          console.error('Error during gateway consumer disconnection:', err);
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', gracefulShutdown);
    process.on('SIGTERM', gracefulShutdown);

  } catch (error) {
    console.error('API Gateway failed to start:', error);
    process.exit(1);
  }
}

main();
