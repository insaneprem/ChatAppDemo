"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sseConnectionManager = void 0;
class SseConnectionManager {
    // Map of userId to active SSE response streams (supports multiple tabs per user)
    connections = new Map();
    /**
     * Registers a new SSE stream for a user.
     */
    addConnection(userId, res) {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no', // Disable buffering for Nginx proxying compatibility
        });
        // Send initial keep-alive comment
        res.write(': sse connection active\n\n');
        const streams = this.connections.get(userId) || [];
        streams.push(res);
        this.connections.set(userId, streams);
        console.log(`SSE channel opened for user: ${userId}`);
        // Manage heartbeat keep-alive to keep the connection alive
        const keepAlive = setInterval(() => {
            res.write(': keep-alive\n\n');
        }, 15000);
        res.on('close', () => {
            console.log(`SSE channel closed for user: ${userId}`);
            clearInterval(keepAlive);
            const current = this.connections.get(userId) || [];
            const updated = current.filter(stream => stream !== res);
            if (updated.length === 0) {
                this.connections.delete(userId);
            }
            else {
                this.connections.set(userId, updated);
            }
        });
    }
    /**
     * Pushes an event down the user's active SSE streams.
     * Returns true if successfully written to at least one stream, false otherwise.
     */
    sendToUser(userId, payload) {
        const streams = this.connections.get(userId);
        if (!streams || streams.length === 0)
            return false;
        const dataStr = `data: ${JSON.stringify(payload)}\n\n`;
        streams.forEach(stream => {
            stream.write(dataStr);
        });
        return true;
    }
}
exports.sseConnectionManager = new SseConnectionManager();
