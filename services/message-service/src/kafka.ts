import { Kafka, Producer } from 'kafkajs';
import { config } from './config';
import { EventEmitter } from 'events';

// In-memory event bus fallback if Kafka is down or disabled
class LocalEventBus extends EventEmitter {
  public publish(topic: string, message: any) {
    this.emit(topic, message);
    console.log(`[LocalEventBus] Published to ${topic}:`, message);
  }
}

export const localEventBus = new LocalEventBus();

let producer: Producer | null = null;
let useLocalFallback = true;

/**
 * Initializes Kafka producer connection, falling back to local event bus if offline.
 */
export async function initKafka(): Promise<void> {
  // If brokers are not configured or set to localhost in an environment where Kafka is not running, fallback gracefully
  if (config.kafka.brokers.length === 0 || config.kafka.brokers[0] === '') {
    console.log('Kafka brokers not configured. Using local in-memory event bus.');
    useLocalFallback = true;
    return;
  }

  try {
    const kafka = new Kafka({
      clientId: config.kafka.clientId,
      brokers: config.kafka.brokers,
      retry: {
        retries: 2, // Low retries for fast failover to local fallback during local dev
      },
    });

    producer = kafka.producer();
    await producer.connect();
    useLocalFallback = false;
    console.log('Kafka Producer connected successfully.');
  } catch (error) {
    console.warn('Failed to connect to Kafka. Falling back to local in-memory event bus:', error);
    useLocalFallback = true;
  }
}

/**
 * Publishes a message event to Kafka (or the local fallback bus).
 */
export async function publishEvent(eventType: string, payload: any): Promise<void> {
  const eventMessage = {
    type: eventType,
    payload,
    timestamp: new Date().toISOString(),
  };

  if (useLocalFallback || !producer) {
    localEventBus.publish(config.kafka.topic, eventMessage);
    return;
  }

  try {
    await producer.send({
      topic: config.kafka.topic,
      messages: [
        {
          key: payload.conversationId || payload.id,
          value: JSON.stringify(eventMessage),
        },
      ],
    });
  } catch (error) {
    console.error('Failed to publish event to Kafka, falling back to local bus:', error);
    localEventBus.publish(config.kafka.topic, eventMessage);
  }
}

/**
 * Clean shutdown for Kafka
 */
export async function disconnectKafka(): Promise<void> {
  if (producer && !useLocalFallback) {
    try {
      await producer.disconnect();
      console.log('Kafka Producer disconnected.');
    } catch (error) {
      console.error('Error disconnecting Kafka Producer:', error);
    }
  }
}
