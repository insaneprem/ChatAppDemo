import * as http from 'http';
import express, { Request, Response } from 'express';
import cors from 'cors';
import { config } from './config';
import { initRabbitMq, enqueueNotification, disconnectRabbitMq } from './rabbitmq';
import { sseConnectionManager } from './sse';

async function main() {
  try {
    const app = express();
    const server = http.createServer(app);

    app.use(cors());
    app.use(express.json());

    // 1. Health check route
    app.get('/health', (req: Request, res: Response) => {
      res.status(200).json({ status: 'healthy', timestamp: new Date().toISOString() });
    });

    // 2. REST Endpoint: Publish a notification task to RabbitMQ
    app.post('/api/notifications', async (req: Request, res: Response) => {
      const { method, recipient, payload } = req.body;

      if (!method || !recipient || !payload) {
        return res.status(400).json({ error: 'Method, recipient, and payload are required' });
      }

      if (!['PUSH', 'EMAIL', 'SMS'].includes(method)) {
        return res.status(400).json({ error: 'Invalid notification method. Must be PUSH, EMAIL, or SMS' });
      }

      try {
        await enqueueNotification(method, recipient, payload);
        res.status(202).json({ success: true, message: 'Notification task accepted' });
      } catch (err: any) {
        res.status(500).json({ error: err.message || 'Failed to enqueue notification task' });
      }
    });

    // 3. SSE Endpoint: Open Server-Sent Events connection stream for real-time browser alerts
    app.get('/api/notifications/subscribe/:userId', (req: Request, res: Response) => {
      const { userId } = req.params;

      if (!userId) {
        return res.status(400).json({ error: 'User ID is required for SSE subscription' });
      }

      // Add connection stream to SSE Manager
      sseConnectionManager.addConnection(userId, res);
    });

    // 4. Initialize RabbitMQ Broker Queues
    await initRabbitMq();

    // 5. Start HTTP server
    server.listen(config.port, '0.0.0.0', () => {
      console.log(`Notification Service is running on http://0.0.0.0:${config.port}`);
      console.log(`SSE Alerts Stream is open on http://0.0.0.0:${config.port}/api/notifications/subscribe/:userId`);
    });

    // 6. Handle graceful shutdown
    const gracefulShutdown = () => {
      console.log('Shutting down Notification Service gracefully...');
      
      server.close(async () => {
        console.log('HTTP Notification server closed.');
        try {
          await disconnectRabbitMq();
          process.exit(0);
        } catch (err) {
          console.error('Error during RabbitMQ disconnection:', err);
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', gracefulShutdown);
    process.on('SIGTERM', gracefulShutdown);

  } catch (error) {
    console.error('Notification Service failed to start:', error);
    process.exit(1);
  }
}

main();
