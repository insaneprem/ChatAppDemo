"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.localEventBus = void 0;
exports.initKafka = initKafka;
exports.publishEvent = publishEvent;
exports.disconnectKafka = disconnectKafka;
const kafkajs_1 = require("kafkajs");
const config_1 = require("./config");
const events_1 = require("events");
// In-memory event bus fallback if Kafka is down or disabled
class LocalEventBus extends events_1.EventEmitter {
    publish(topic, message) {
        this.emit(topic, message);
        console.log(`[LocalEventBus] Published to ${topic}:`, message);
    }
}
exports.localEventBus = new LocalEventBus();
let producer = null;
let useLocalFallback = true;
/**
 * Initializes Kafka producer connection, falling back to local event bus if offline.
 */
async function initKafka() {
    // If brokers are not configured or set to localhost in an environment where Kafka is not running, fallback gracefully
    if (config_1.config.kafka.brokers.length === 0 || config_1.config.kafka.brokers[0] === '') {
        console.log('Kafka brokers not configured. Using local in-memory event bus.');
        useLocalFallback = true;
        return;
    }
    try {
        const kafka = new kafkajs_1.Kafka({
            clientId: config_1.config.kafka.clientId,
            brokers: config_1.config.kafka.brokers,
            retry: {
                retries: 2, // Low retries for fast failover to local fallback during local dev
            },
        });
        producer = kafka.producer();
        await producer.connect();
        useLocalFallback = false;
        console.log('Kafka Producer connected successfully.');
    }
    catch (error) {
        console.warn('Failed to connect to Kafka. Falling back to local in-memory event bus:', error);
        useLocalFallback = true;
    }
}
/**
 * Publishes a message event to Kafka (or the local fallback bus).
 */
async function publishEvent(eventType, payload) {
    const eventMessage = {
        type: eventType,
        payload,
        timestamp: new Date().toISOString(),
    };
    if (useLocalFallback || !producer) {
        exports.localEventBus.publish(config_1.config.kafka.topic, eventMessage);
        return;
    }
    try {
        await producer.send({
            topic: config_1.config.kafka.topic,
            messages: [
                {
                    key: payload.conversationId || payload.id,
                    value: JSON.stringify(eventMessage),
                },
            ],
        });
    }
    catch (error) {
        console.error('Failed to publish event to Kafka, falling back to local bus:', error);
        exports.localEventBus.publish(config_1.config.kafka.topic, eventMessage);
    }
}
/**
 * Clean shutdown for Kafka
 */
async function disconnectKafka() {
    if (producer && !useLocalFallback) {
        try {
            await producer.disconnect();
            console.log('Kafka Producer disconnected.');
        }
        catch (error) {
            console.error('Error disconnecting Kafka Producer:', error);
        }
    }
}
