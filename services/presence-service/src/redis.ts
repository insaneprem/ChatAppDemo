import { createClient } from 'redis';
import { config } from './config';

export const redisClient = createClient({
  url: config.redisUrl,
});

redisClient.on('error', (err) => {
  console.error('Redis Client Error in Presence Service:', err);
});

redisClient.on('connect', () => {
  console.log('Redis connected successfully in Presence Service.');
});

export async function initRedis(): Promise<void> {
  try {
    await redisClient.connect();
  } catch (error) {
    console.error('Failed to connect to Redis inside Presence Service:', error);
    throw error;
  }
}
