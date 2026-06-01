import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  port: parseInt(process.env.CHAT_SERVICE_PORT || '50055', 10),
  mongoUrl: process.env.MONGO_URL || 'mongodb://localhost:27017/chatly_msg',
  kafka: {
    clientId: 'chatly-chat-service',
    brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
    topic: 'chatly-chat-events',
  },
};
