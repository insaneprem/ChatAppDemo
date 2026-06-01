import * as dotenv from 'dotenv';
import * as path from 'path';

// Load env variables
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  port: parseInt(process.env.AUTH_SERVICE_PORT || '50051', 10),
  databaseUrl: process.env.DATABASE_URL || 'postgresql://chatly:chatly_dev@localhost:5432/chatly_db',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'chatly_access_secret_123_change_in_prod',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'chatly_refresh_secret_456_change_in_prod',
    accessExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
    refreshExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',
  },
};
