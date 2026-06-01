/**
 * Initializes the event consumer, prioritizing Kafka and falling back to Redis Pub/Sub.
 */
export declare function initEventConsumer(): Promise<void>;
/**
 * Clean shutdown
 */
export declare function disconnectConsumer(): Promise<void>;
//# sourceMappingURL=kafka-consumer.d.ts.map