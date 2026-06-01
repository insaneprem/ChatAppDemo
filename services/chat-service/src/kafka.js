"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.localChatBus = void 0;
exports.initKafka = initKafka;
exports.publishChatEvent = publishChatEvent;
exports.disconnectKafka = disconnectKafka;
const kafkajs_1 = require("kafkajs");
const config_1 = require("./config");
const events_1 = require("events");
class LocalChatBus extends events_1.EventEmitter {
    publish(topic, message) {
        this.emit(topic, message);
        console.log(`[LocalChatBus] Published to ${topic}:`, message);
    }
}
exports.localChatBus = new LocalChatBus();
let producer = null;
let useLocalFallback = true;
async function initKafka() {
    if (config_1.config.kafka.brokers.length === 0 || config_1.config.kafka.brokers[0] === '') {
        console.log('Chat: Kafka brokers not configured. Using local event bus.');
        useLocalFallback = true;
        return;
    }
    try {
        const kafka = new kafkajs_1.Kafka({
            clientId: config_1.config.kafka.clientId,
            brokers: config_1.config.kafka.brokers,
            retry: { retries: 2 },
        });
        producer = kafka.producer();
        await producer.connect();
        useLocalFallback = false;
        console.log('Chat: Kafka Producer connected successfully.');
    }
    catch (error) {
        console.warn('Chat: Failed to connect to Kafka, using local fallback:', error);
        useLocalFallback = true;
    }
}
async function publishChatEvent(eventType, payload) {
    const eventMessage = {
        type: eventType,
        payload,
        timestamp: new Date().toISOString(),
    };
    if (useLocalFallback || !producer) {
        exports.localChatBus.publish(config_1.config.kafka.topic, eventMessage);
        return;
    }
    try {
        await producer.send({
            topic: config_1.config.kafka.topic,
            messages: [
                {
                    key: payload.groupId || payload.id,
                    value: JSON.stringify(eventMessage),
                },
            ],
        });
    }
    catch (error) {
        console.error('Chat: Failed to publish to Kafka, falling back to local bus:', error);
        exports.localChatBus.publish(config_1.config.kafka.topic, eventMessage);
    }
}
async function disconnectKafka() {
    if (producer && !useLocalFallback) {
        try {
            await producer.disconnect();
            console.log('Chat: Kafka Producer disconnected.');
        }
        catch (error) {
            console.error('Chat: Error disconnecting Kafka Producer:', error);
        }
    }
}
