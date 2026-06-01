import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  port: parseInt(process.env.USER_SERVICE_PORT || '50052', 10),
  databaseUrl: process.env.DATABASE_URL || 'postgresql://chatly:chatly_dev@localhost:5432/chatly_db',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  cacheExpirySeconds: 3600, // 1 hour profile cache
};
