"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initEventConsumer = initEventConsumer;
exports.disconnectConsumer = disconnectConsumer;
const kafkajs_1 = require("kafkajs");
const redis_1 = require("redis");
const config_1 = require("./config");
const websockets_1 = require("./websockets");
let kafkaConsumer = null;
let redisSubClient = null;
let useRedisFallback = true;
/**
 * Initializes the event consumer, prioritizing Kafka and falling back to Redis Pub/Sub.
 */
async function initEventConsumer() {
    // Try Kafka first if configured
    if (config_1.config.kafka.brokers.length > 0 && config_1.config.kafka.brokers[0] !== '') {
        try {
            const kafka = new kafkajs_1.Kafka({
                clientId: 'api-gateway-consumer',
                brokers: config_1.config.kafka.brokers,
                retry: { retries: 2 },
            });
            kafkaConsumer = kafka.consumer({ groupId: config_1.config.kafka.groupId });
            await kafkaConsumer.connect();
            // Subscribe to both message and presence topics
            await kafkaConsumer.subscribe({ topic: config_1.config.kafka.topics.message, fromBeginning: false });
            await kafkaConsumer.subscribe({ topic: config_1.config.kafka.topics.presence, fromBeginning: false });
            await kafkaConsumer.run({
                eachMessage: async ({ topic, partition, message }) => {
                    if (!message.value)
                        return;
                    try {
                        const event = JSON.parse(message.value.toString());
                        handleGlobalEvent(event);
                    }
                    catch (err) {
                        console.error('Error parsing Kafka event:', err);
                    }
                },
            });
            useRedisFallback = false;
            console.log('Event Consumer: Kafka subscription active.');
            return;
        }
        catch (error) {
            console.warn('Event Consumer: Kafka connection failed. Falling back to Redis Pub/Sub:', error);
        }
    }
    // Fallback to Redis Pub/Sub
    try {
        redisSubClient = (0, redis_1.createClient)({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
        redisSubClient.on('error', (err) => console.error('Redis Pub/Sub Client Error:', err));
        await redisSubClient.connect();
        // Subscribe to unified redis events channel
        await redisSubClient.subscribe('chatly:events', (message) => {
            try {
                const event = JSON.parse(message);
                handleGlobalEvent(event);
            }
            catch (err) {
                console.error('Error parsing Redis Pub/Sub event:', err);
            }
        });
        useRedisFallback = true;
        console.log('Event Consumer: Redis Pub/Sub fallback active.');
    }
    catch (error) {
        console.error('Event Consumer: Both Kafka and Redis Pub/Sub connections failed. Real-time updates will be limited to in-process connections:', error);
    }
}
/**
 * Handles incoming real-time events and translates them to active client WebSockets.
 */
function handleGlobalEvent(event) {
    const { type, payload } = event;
    console.log(`[Event Bus Event] Received ${type}:`, payload);
    switch (type) {
        case 'MESSAGE_SENT': {
            const message = payload;
            // Route new message to the receiver
            if (message.receiverId) {
                (0, websockets_1.sendToUser)(message.receiverId, { event: 'NEW_MESSAGE', data: message });
            }
            break;
        }
        case 'MESSAGE_DELIVERED':
        case 'MESSAGE_READ': {
            const { messageId, conversationId, status, userId } = payload;
            // Route message status receipt to the sender (or participants in the conversation)
            if (conversationId.includes('_')) {
                const participants = conversationId.split('_');
                const senderId = participants.find((id) => id !== userId);
                if (senderId) {
                    (0, websockets_1.sendToUser)(senderId, {
                        event: 'MESSAGE_STATUS_UPDATED',
                        data: { messageId, conversationId, status },
                    });
                }
            }
            break;
        }
        case 'MESSAGE_EDITED': {
            const message = payload;
            if (message.receiverId) {
                (0, websockets_1.sendToUser)(message.receiverId, { event: 'MESSAGE_EDITED', data: message });
            }
            break;
        }
        case 'MESSAGE_DELETED': {
            const { messageId, conversationId, senderId } = payload;
            if (conversationId.includes('_')) {
                const participants = conversationId.split('_');
                const recipientId = participants.find((id) => id !== senderId);
                if (recipientId) {
                    (0, websockets_1.sendToUser)(recipientId, {
                        event: 'MESSAGE_DELETED',
                        data: { messageId, conversationId },
                    });
                }
            }
            break;
        }
        case 'PRESENCE_CHANGED': {
            const { userId, online, lastSeen } = payload;
            // In a full implementation, we lookup contacts of this user and send updates.
            // For real-time updates of active chat partners, we can broadcast or let the gateway handle it.
            // Let's broadcast this presence update so active clients can update their UI instantly!
            broadcastGlobalPresence(userId, online, lastSeen);
            break;
        }
        default:
            console.log(`Unhandled global event type: ${type}`);
    }
}
/**
 * Broadcasts user presence changes to active connections.
 */
function broadcastGlobalPresence(userId, online, lastSeen) {
    // Push presence updates directly to active users. In production, we'd only push to their active contacts.
    // For maximum compatibility and visual WOW factor, we distribute it to active WebSocket connections.
    const payload = {
        event: 'USER_PRESENCE_UPDATED',
        data: { userId, online, lastSeen },
    };
    // Iterate through all connected sockets in memory and push status
    const { activeConnections } = require('./websockets');
    for (const [connUserId, sockets] of activeConnections.entries()) {
        if (connUserId !== userId) { // Don't send presence to yourself
            sockets.forEach((ws) => {
                if (ws.readyState === 1 /* OPEN */) {
                    ws.send(JSON.stringify(payload));
                }
            });
        }
    }
}
/**
 * Clean shutdown
 */
async function disconnectConsumer() {
    if (kafkaConsumer && !useRedisFallback) {
        try {
            await kafkaConsumer.disconnect();
            console.log('Event Consumer: Kafka disconnected.');
        }
        catch (error) {
            console.error('Event Consumer: Error disconnecting Kafka:', error);
        }
    }
    if (redisSubClient && useRedisFallback) {
        try {
            await redisSubClient.quit();
            console.log('Event Consumer: Redis Pub/Sub disconnected.');
        }
        catch (error) {
            console.error('Event Consumer: Error disconnecting Redis Pub/Sub:', error);
        }
    }
}
