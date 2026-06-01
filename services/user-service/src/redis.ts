import { createClient } from 'redis';
import { config } from './config';

export const redisClient = createClient({
  url: config.redisUrl,
});

redisClient.on('error', (err) => {
  console.error('Redis Client Error:', err);
});

redisClient.on('connect', () => {
  console.log('Redis Cache connected successfully.');
});

export async function initRedis(): Promise<void> {
  try {
    await redisClient.connect();
  } catch (error) {
    console.error('Failed to connect to Redis cache:', error);
  }
}
