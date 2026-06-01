import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  port: parseInt(process.env.NOTIFICATION_SERVICE_PORT || '50056', 10),
  rabbitmqUrl: process.env.RABBITMQ_URL || 'amqp://chatly:chatly_dev@localhost:5672',
  amqp: {
    exchange: 'chatly-notifications',
    queue: 'notification-tasks',
    dlx: 'chatly-notifications-dlx',
    dlq: 'notification-tasks-dlq',
    routingKey: 'notification.send',
    dlqRoutingKey: 'notification.failed',
  },
};
