import { Kafka, Producer } from 'kafkajs';
import { config } from './config';
import { EventEmitter } from 'events';

class LocalPresenceBus extends EventEmitter {
  public publish(topic: string, message: any) {
    this.emit(topic, message);
    console.log(`[LocalPresenceBus] Published to ${topic}:`, message);
  }
}

export const localPresenceBus = new LocalPresenceBus();

let producer: Producer | null = null;
let useLocalFallback = true;

export async function initKafka(): Promise<void> {
  if (config.kafka.brokers.length === 0 || config.kafka.brokers[0] === '') {
    console.log('Presence: Kafka brokers not configured. Using local event bus.');
    useLocalFallback = true;
    return;
  }

  try {
    const kafka = new Kafka({
      clientId: config.kafka.clientId,
      brokers: config.kafka.brokers,
      retry: {
        retries: 2,
      },
    });

    producer = kafka.producer();
    await producer.connect();
    useLocalFallback = false;
    console.log('Presence: Kafka Producer connected successfully.');
  } catch (error) {
    console.warn('Presence: Failed to connect to Kafka, using local fallback:', error);
    useLocalFallback = true;
  }
}

export async function publishPresenceEvent(eventType: string, payload: any): Promise<void> {
  const eventMessage = {
    type: eventType,
    payload,
    timestamp: new Date().toISOString(),
  };

  if (useLocalFallback || !producer) {
    localPresenceBus.publish(config.kafka.topic, eventMessage);
    return;
  }

  try {
    await producer.send({
      topic: config.kafka.topic,
      messages: [
        {
          key: payload.userId,
          value: JSON.stringify(eventMessage),
        },
      ],
    });
  } catch (error) {
    console.error('Presence: Failed to publish to Kafka, falling back to local bus:', error);
    localPresenceBus.publish(config.kafka.topic, eventMessage);
  }
}

export async function disconnectKafka(): Promise<void> {
  if (producer && !useLocalFallback) {
    try {
      await producer.disconnect();
      console.log('Presence: Kafka Producer disconnected.');
    } catch (error) {
      console.error('Presence: Error disconnecting Kafka Producer:', error);
    }
  }
}
