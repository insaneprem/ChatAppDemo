import { EventEmitter } from 'events';
declare class LocalEventBus extends EventEmitter {
    publish(topic: string, message: any): void;
}
export declare const localEventBus: LocalEventBus;
/**
 * Initializes Kafka producer connection, falling back to local event bus if offline.
 */
export declare function initKafka(): Promise<void>;
/**
 * Publishes a message event to Kafka (or the local fallback bus).
 */
export declare function publishEvent(eventType: string, payload: any): Promise<void>;
/**
 * Clean shutdown for Kafka
 */
export declare function disconnectKafka(): Promise<void>;
export {};
//# sourceMappingURL=kafka.d.ts.map