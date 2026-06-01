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
const grpc = __importStar(require("@grpc/grpc-js"));
const proto_1 = require("@chatly/proto");
const config_1 = require("./config");
const db_1 = require("./db");
const kafka_1 = require("./kafka");
const service_1 = require("./service");
async function main() {
    try {
        // 1. Initialize MongoDB
        await (0, db_1.connectMongo)();
        // 2. Initialize Kafka Producer
        await (0, kafka_1.initKafka)();
        // 3. Load message protobuf definition
        const proto = (0, proto_1.loadProto)(proto_1.PROTO_PATHS.message);
        if (!proto || !proto.chatly || !proto.chatly.message) {
            throw new Error('Failed to resolve message package in protobuf definitions');
        }
        const messagePackage = proto.chatly.message;
        // 4. Create and configure gRPC Server
        const server = new grpc.Server();
        server.addService(messagePackage.MessageService.service, service_1.messageServiceHandlers);
        const bindAddress = `0.0.0.0:${config_1.config.port}`;
        server.bindAsync(bindAddress, grpc.ServerCredentials.createInsecure(), (err, port) => {
            if (err) {
                console.error(`Failed to bind message service to port ${config_1.config.port}:`, err);
                process.exit(1);
            }
            console.log(`Message Service is running on port ${port}`);
        });
        // 5. Handle graceful shutdown
        const gracefulShutdown = () => {
            console.log('Shutting down Message Service gracefully...');
            server.tryShutdown(async (err) => {
                if (err) {
                    console.error('Error during gRPC server shutdown:', err);
                }
                try {
                    await (0, db_1.disconnectMongo)();
                    await (0, kafka_1.disconnectKafka)();
                    process.exit(0);
                }
                catch (shutdownErr) {
                    console.error('Error during database/event-stream disconnection:', shutdownErr);
                    process.exit(1);
                }
            });
        };
        process.on('SIGINT', gracefulShutdown);
        process.on('SIGTERM', gracefulShutdown);
    }
    catch (error) {
        console.error('Message Service failed to start:', error);
        process.exit(1);
    }
}
main();
