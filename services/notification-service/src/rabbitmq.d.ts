/**
 * Initializes RabbitMQ connection, declaring primary and dead-letter exchanges/queues.
 */
export declare function initRabbitMq(): Promise<void>;
/**
 * Publishes a notification task to the queue (or executes in-memory if in fallback mode).
 */
export declare function enqueueNotification(method: 'PUSH' | 'EMAIL' | 'SMS', recipient: string, payload: any): Promise<void>;
/**
 * Clean shutdown for RabbitMQ
 */
export declare function disconnectRabbitMq(): Promise<void>;
//# sourceMappingURL=rabbitmq.d.ts.map