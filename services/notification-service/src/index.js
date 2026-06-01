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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http = __importStar(require("http"));
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const config_1 = require("./config");
const rabbitmq_1 = require("./rabbitmq");
const sse_1 = require("./sse");
async function main() {
    try {
        const app = (0, express_1.default)();
        const server = http.createServer(app);
        app.use((0, cors_1.default)());
        app.use(express_1.default.json());
        // 1. Health check route
        app.get('/health', (req, res) => {
            res.status(200).json({ status: 'healthy', timestamp: new Date().toISOString() });
        });
        // 2. REST Endpoint: Publish a notification task to RabbitMQ
        app.post('/api/notifications', async (req, res) => {
            const { method, recipient, payload } = req.body;
            if (!method || !recipient || !payload) {
                return res.status(400).json({ error: 'Method, recipient, and payload are required' });
            }
            if (!['PUSH', 'EMAIL', 'SMS'].includes(method)) {
                return res.status(400).json({ error: 'Invalid notification method. Must be PUSH, EMAIL, or SMS' });
            }
            try {
                await (0, rabbitmq_1.enqueueNotification)(method, recipient, payload);
                res.status(202).json({ success: true, message: 'Notification task accepted' });
            }
            catch (err) {
                res.status(500).json({ error: err.message || 'Failed to enqueue notification task' });
            }
        });
        // 3. SSE Endpoint: Open Server-Sent Events connection stream for real-time browser alerts
        app.get('/api/notifications/subscribe/:userId', (req, res) => {
            const { userId } = req.params;
            if (!userId) {
                return res.status(400).json({ error: 'User ID is required for SSE subscription' });
            }
            // Add connection stream to SSE Manager
            sse_1.sseConnectionManager.addConnection(userId, res);
        });
        // 4. Initialize RabbitMQ Broker Queues
        await (0, rabbitmq_1.initRabbitMq)();
        // 5. Start HTTP server
        server.listen(config_1.config.port, '0.0.0.0', () => {
            console.log(`Notification Service is running on http://0.0.0.0:${config_1.config.port}`);
            console.log(`SSE Alerts Stream is open on http://0.0.0.0:${config_1.config.port}/api/notifications/subscribe/:userId`);
        });
        // 6. Handle graceful shutdown
        const gracefulShutdown = () => {
            console.log('Shutting down Notification Service gracefully...');
            server.close(async () => {
                console.log('HTTP Notification server closed.');
                try {
                    await (0, rabbitmq_1.disconnectRabbitMq)();
                    process.exit(0);
                }
                catch (err) {
                    console.error('Error during RabbitMQ disconnection:', err);
                    process.exit(1);
                }
            });
        };
        process.on('SIGINT', gracefulShutdown);
        process.on('SIGTERM', gracefulShutdown);
    }
    catch (error) {
        console.error('Notification Service failed to start:', error);
        process.exit(1);
    }
}
main();
