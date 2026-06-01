import { v4 as uuidv4 } from 'uuid';

/**
 * Generates a unique correlation ID for request tracing.
 */
export function generateCorrelationId(): string {
  return uuidv4();
}

/**
 * Returns a promise that resolves after a specified number of milliseconds.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries an asynchronous function with exponential backoff.
 * 
 * @param fn The function to retry.
 * @param retries The maximum number of retry attempts.
 * @param delay The initial delay in milliseconds.
 * @param factor The multiplication factor for exponential backoff (default is 2).
 */
export async function retry<T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 1000,
  factor = 2
): Promise<T> {
  let attempt = 0;

  while (true) {
    try {
      return await fn();
    } catch (error) {
      attempt++;
      if (attempt > retries) {
        throw error;
      }
      
      const waitTime = delay * Math.pow(factor, attempt - 1);
      await sleep(waitTime);
    }
  }
}
