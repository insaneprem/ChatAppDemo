"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activeConnections = void 0;
exports.initWebSocketServer = initWebSocketServer;
exports.sendToUser = sendToUser;
const ws_1 = require("ws");
const jwt = __importStar(require("jsonwebtoken"));
const config_1 = require("../config");
const grpc_clients_1 = require("../grpc-clients");
const utils_1 = require("../utils");
// Global map tracking active connections per user (supporting multiple devices/tabs per user)
exports.activeConnections = new Map();
function initWebSocketServer(server) {
    const wss = new ws_1.WebSocketServer({ noServer: true });
    // Handle manual upgrade so we can authorize users via query token
    server.on('upgrade', (request, socket, head) => {
        const url = new URL(request.url || '', `http://${request.headers.host}`);
        const token = url.searchParams.get('token');
        if (!token) {
            console.warn('WebSocket upgrade rejected: No token provided');
            socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
            socket.destroy();
            return;
        }
        try {
            const decoded = jwt.verify(token, config_1.config.jwtAccessSecret);
            const user = {
                userId: decoded.userId,
                phone: decoded.phone,
            };
            wss.handleUpgrade(request, socket, head, (ws) => {
                wss.emit('connection', ws, user);
            });
        }
        catch (err) {
            console.warn('WebSocket upgrade rejected: Invalid token');
            socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
            socket.destroy();
        }
    });
    wss.on('connection', async (ws, user) => {
        const { userId } = user;
        const clientId = uuidFromSocket(ws);
        console.log(`User connected via WebSockets: ${userId} (device: ${clientId})`);
        // 1. Add connection to active map
        const sockets = exports.activeConnections.get(userId) || [];
        sockets.push(ws);
        exports.activeConnections.set(userId, sockets);
        // 2. Mark user as online in Presence Service
        try {
            await (0, utils_1.promisifyGrpc)(grpc_clients_1.presenceClient.setOnline.bind(grpc_clients_1.presenceClient), { userId, clientId });
        }
        catch (err) {
            console.error('Failed to set online status in presence microservice:', err);
        }
        // 3. Keepalive ping-pong to clean up dead TCP connections
        const keepAliveInterval = setInterval(() => {
            if (ws.readyState === ws_1.WebSocket.OPEN) {
                ws.ping();
            }
        }, 30000);
        // 4. Handle incoming socket messages
        ws.on('message', async (data) => {
            try {
                const messageStr = data.toString();
                const payload = JSON.parse(messageStr);
                const { event, data: eventData } = payload;
                if (!event)
                    return;
                switch (event) {
                    case 'SEND_MESSAGE': {
                        const { receiverId, content, type, replyToId, mediaUrl, conversationId } = eventData;
                        // Translate WebSocket event to gRPC message-service SendMessage call
                        try {
                            const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.messageClient.sendMessage.bind(grpc_clients_1.messageClient), {
                                senderId: userId,
                                receiverId,
                                content,
                                type,
                                replyToId,
                                mediaUrl,
                                conversationId,
                            });
                            // Echo message back to sender device for confirmation
                            ws.send(JSON.stringify({ event: 'MESSAGE_SENT_CONFIRMED', data: response.message }));
                        }
                        catch (err) {
                            ws.send(JSON.stringify({ event: 'ERROR', data: { message: err.details || err.message } }));
                        }
                        break;
                    }
                    case 'HEARTBEAT': {
                        // Heartbeat to keep presence active in Redis
                        try {
                            await (0, utils_1.promisifyGrpc)(grpc_clients_1.presenceClient.setOnline.bind(grpc_clients_1.presenceClient), { userId, clientId });
                        }
                        catch (err) {
                            console.error('Heartbeat update failed:', err);
                        }
                        break;
                    }
                    case 'TYPING_STARTED': {
                        const { conversationId } = eventData;
                        // Broadcast typing events inside conversation
                        broadcastToConversation(conversationId, userId, {
                            event: 'TYPING_STARTED',
                            data: { conversationId, userId },
                        });
                        break;
                    }
                    case 'TYPING_STOPPED': {
                        const { conversationId } = eventData;
                        broadcastToConversation(conversationId, userId, {
                            event: 'TYPING_STOPPED',
                            data: { conversationId, userId },
                        });
                        break;
                    }
                    default:
                        console.log(`Unknown socket event: ${event}`);
                }
            }
            catch (err) {
                console.error('Error handling WebSocket message:', err);
            }
        });
        // 5. Handle disconnection
        ws.on('close', async () => {
            console.log(`WebSocket closed for user: ${userId} (device: ${clientId})`);
            clearInterval(keepAliveInterval);
            // Remove from map
            const currentSockets = exports.activeConnections.get(userId) || [];
            const updatedSockets = currentSockets.filter((s) => s !== ws);
            if (updatedSockets.length === 0) {
                exports.activeConnections.delete(userId);
            }
            else {
                exports.activeConnections.set(userId, updatedSockets);
            }
            // Mark user offline in Presence Service
            try {
                await (0, utils_1.promisifyGrpc)(grpc_clients_1.presenceClient.setOffline.bind(grpc_clients_1.presenceClient), { userId, clientId });
            }
            catch (err) {
                console.error('Failed to set offline status in presence microservice:', err);
            }
        });
        ws.on('error', (err) => {
            console.error(`WebSocket error for user ${userId}:`, err);
        });
    });
}
// Generate simple mock client/device ID from socket reference
function uuidFromSocket(ws) {
    // Extract custom identity or generate random suffix
    return `web_${Math.floor(Math.random() * 1000000)}`;
}
// Direct broadcast utility to active users in a conversation (excluding the sender)
async function broadcastToConversation(conversationId, senderId, messagePayload) {
    // If conversationId is DM structure (e.g. userA_userB), broadcast to userB if active
    if (conversationId.includes('_')) {
        const participants = conversationId.split('_');
        const recipientId = participants.find((id) => id !== senderId);
        if (recipientId) {
            sendToUser(recipientId, messagePayload);
        }
    }
    else {
        // For groups: Group membership info is resolved via chat/user service, 
        // which in high-scale is published via event streams. 
        // For local typing indicators, we let socket clients broadcast directly.
    }
}
/**
 * Pushes a real-time event to all active sockets belonging to a user.
 */
function sendToUser(userId, payload) {
    const sockets = exports.activeConnections.get(userId);
    if (!sockets || sockets.length === 0)
        return;
    const dataStr = JSON.stringify(payload);
    sockets.forEach((ws) => {
        if (ws.readyState === ws_1.WebSocket.OPEN) {
            ws.send(dataStr);
        }
    });
}
