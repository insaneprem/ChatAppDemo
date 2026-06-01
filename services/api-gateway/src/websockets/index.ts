import * as http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import * as jwt from 'jsonwebtoken';
import { config } from '../config';
import { presenceClient, messageClient } from '../grpc-clients';
import { promisifyGrpc } from '../utils';

// Global map tracking active connections per user (supporting multiple devices/tabs per user)
export const activeConnections = new Map<string, WebSocket[]>();

export function initWebSocketServer(server: http.Server) {
  const wss = new WebSocketServer({ noServer: true });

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
      const decoded = jwt.verify(token, config.jwtAccessSecret) as any;
      const user = {
        userId: decoded.userId,
        phone: decoded.phone,
      };

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, user);
      });
    } catch (err) {
      console.warn('WebSocket upgrade rejected: Invalid token');
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
    }
  });

  wss.on('connection', async (ws: WebSocket, user: { userId: string; phone: string }) => {
    const { userId } = user;
    const clientId = uuidFromSocket(ws);
    console.log(`User connected via WebSockets: ${userId} (device: ${clientId})`);

    // 1. Add connection to active map
    const sockets = activeConnections.get(userId) || [];
    sockets.push(ws);
    activeConnections.set(userId, sockets);

    // 2. Mark user as online in Presence Service
    try {
      await promisifyGrpc<any, any>(
        presenceClient.setOnline.bind(presenceClient),
        { userId, clientId }
      );
    } catch (err) {
      console.error('Failed to set online status in presence microservice:', err);
    }

    // 3. Keepalive ping-pong to clean up dead TCP connections
    const keepAliveInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }, 30000);

    // 4. Handle incoming socket messages
    ws.on('message', async (data) => {
      try {
        const messageStr = data.toString();
        const payload = JSON.parse(messageStr);
        const { event, data: eventData } = payload;

        if (!event) return;

        switch (event) {
          case 'SEND_MESSAGE': {
            const { receiverId, content, type, replyToId, mediaUrl, conversationId } = eventData;
            // Translate WebSocket event to gRPC message-service SendMessage call
            try {
              const response = await promisifyGrpc<any, any>(
                messageClient.sendMessage.bind(messageClient),
                {
                  senderId: userId,
                  receiverId,
                  content,
                  type,
                  replyToId,
                  mediaUrl,
                  conversationId,
                }
              );
              
              // Echo message back to sender device for confirmation
              ws.send(JSON.stringify({ event: 'MESSAGE_SENT_CONFIRMED', data: response.message }));
            } catch (err: any) {
              ws.send(JSON.stringify({ event: 'ERROR', data: { message: err.details || err.message } }));
            }
            break;
          }

          case 'HEARTBEAT': {
            // Heartbeat to keep presence active in Redis
            try {
              await promisifyGrpc<any, any>(
                presenceClient.setOnline.bind(presenceClient),
                { userId, clientId }
              );
            } catch (err) {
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
      } catch (err) {
        console.error('Error handling WebSocket message:', err);
      }
    });

    // 5. Handle disconnection
    ws.on('close', async () => {
      console.log(`WebSocket closed for user: ${userId} (device: ${clientId})`);
      clearInterval(keepAliveInterval);

      // Remove from map
      const currentSockets = activeConnections.get(userId) || [];
      const updatedSockets = currentSockets.filter((s) => s !== ws);
      if (updatedSockets.length === 0) {
        activeConnections.delete(userId);
      } else {
        activeConnections.set(userId, updatedSockets);
      }

      // Mark user offline in Presence Service
      try {
        await promisifyGrpc<any, any>(
          presenceClient.setOffline.bind(presenceClient),
          { userId, clientId }
        );
      } catch (err) {
        console.error('Failed to set offline status in presence microservice:', err);
      }
    });

    ws.on('error', (err) => {
      console.error(`WebSocket error for user ${userId}:`, err);
    });
  });
}

// Generate simple mock client/device ID from socket reference
function uuidFromSocket(ws: WebSocket): string {
  // Extract custom identity or generate random suffix
  return `web_${Math.floor(Math.random() * 1000000)}`;
}

// Direct broadcast utility to active users in a conversation (excluding the sender)
async function broadcastToConversation(conversationId: string, senderId: string, messagePayload: any) {
  // If conversationId is DM structure (e.g. userA_userB), broadcast to userB if active
  if (conversationId.includes('_')) {
    const participants = conversationId.split('_');
    const recipientId = participants.find((id) => id !== senderId);
    
    if (recipientId) {
      sendToUser(recipientId, messagePayload);
    }
  } else {
    // For groups: Group membership info is resolved via chat/user service, 
    // which in high-scale is published via event streams. 
    // For local typing indicators, we let socket clients broadcast directly.
  }
}

/**
 * Pushes a real-time event to all active sockets belonging to a user.
 */
export function sendToUser(userId: string, payload: any) {
  const sockets = activeConnections.get(userId);
  if (!sockets || sockets.length === 0) return;

  const dataStr = JSON.stringify(payload);
  sockets.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(dataStr);
    }
  });
}
