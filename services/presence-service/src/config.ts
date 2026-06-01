import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  port: parseInt(process.env.PRESENCE_SERVICE_PORT || '50054', 10),
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  kafka: {
    clientId: 'chatly-presence-service',
    brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
    topic: 'chatly-presence-events',
  },
  heartbeatTtlSeconds: 30, // 30 seconds TTL for heartbeats
};
