import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'chatly_access_secret_123_change_in_prod',
  services: {
    auth: process.env.AUTH_SERVICE_URL || 'localhost:50051',
    user: process.env.USER_SERVICE_URL || 'localhost:50052',
    message: process.env.MESSAGE_SERVICE_URL || 'localhost:50053',
    presence: process.env.PRESENCE_SERVICE_URL || 'localhost:50054',
    chat: process.env.CHAT_SERVICE_URL || 'localhost:50055',
  },
  kafka: {
    brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
    topics: {
      message: 'chatly-message-events',
      presence: 'chatly-presence-events',
    },
    groupId: 'chatly-api-gateway',
  },
};
