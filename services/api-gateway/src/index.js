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
const auth_1 = require("./routes/auth");
const user_1 = require("./routes/user");
const message_1 = require("./routes/message");
const websockets_1 = require("./websockets");
const kafka_consumer_1 = require("./kafka-consumer");
async function main() {
    try {
        const app = (0, express_1.default)();
        const server = http.createServer(app);
        // 1. Configure standard global middlewares
        app.use((0, cors_1.default)());
        app.use(express_1.default.json());
        // 2. Health check route
        app.get('/health', (req, res) => {
            res.status(200).json({ status: 'healthy', timestamp: new Date().toISOString() });
        });
        // 3. Mount REST endpoints translating to gRPC
        app.use('/api/auth', auth_1.authRoutes);
        app.use('/api/users', user_1.userRoutes);
        app.use('/api/messages', message_1.messageRoutes);
        // 4. Initialize WebSocket server for real-time channels
        (0, websockets_1.initWebSocketServer)(server);
        // 5. Connect background event subscription pipeline (Kafka or Redis Pub/Sub)
        await (0, kafka_consumer_1.initEventConsumer)();
        // 6. Start HTTP server
        server.listen(config_1.config.port, '0.0.0.0', () => {
            console.log(`API Gateway is running on http://0.0.0.0:${config_1.config.port}`);
            console.log(`WebSocket Server is listening on ws://0.0.0.0:${config_1.config.port}`);
        });
        // 7. Handle graceful shutdown
        const gracefulShutdown = () => {
            console.log('Shutting down API Gateway gracefully...');
            server.close(async () => {
                console.log('HTTP and WebSocket servers closed.');
                try {
                    await (0, kafka_consumer_1.disconnectConsumer)();
                    process.exit(0);
                }
                catch (err) {
                    console.error('Error during gateway consumer disconnection:', err);
                    process.exit(1);
                }
            });
        };
        process.on('SIGINT', gracefulShutdown);
        process.on('SIGTERM', gracefulShutdown);
    }
    catch (error) {
        console.error('API Gateway failed to start:', error);
        process.exit(1);
    }
}
main();
