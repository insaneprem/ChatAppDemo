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
const redis_1 = require("./redis");
const service_1 = require("./service");
async function main() {
    try {
        // 1. Initialize Redis Cache
        await (0, redis_1.initRedis)();
        // 2. Load user protobuf definition
        const proto = (0, proto_1.loadProto)(proto_1.PROTO_PATHS.user);
        if (!proto || !proto.chatly || !proto.chatly.user) {
            throw new Error('Failed to resolve user package in protobuf definitions');
        }
        const userPackage = proto.chatly.user;
        // 3. Create and configure gRPC Server
        const server = new grpc.Server();
        server.addService(userPackage.UserService.service, service_1.userServiceHandlers);
        const bindAddress = `0.0.0.0:${config_1.config.port}`;
        server.bindAsync(bindAddress, grpc.ServerCredentials.createInsecure(), (err, port) => {
            if (err) {
                console.error(`Failed to bind user service to port ${config_1.config.port}:`, err);
                process.exit(1);
            }
            console.log(`User Service is running on port ${port}`);
        });
        // 4. Handle graceful shutdown
        const gracefulShutdown = () => {
            console.log('Shutting down User Service gracefully...');
            server.tryShutdown(async (err) => {
                if (err) {
                    console.error('Error during gRPC server shutdown:', err);
                }
                try {
                    await db_1.pool.end();
                    console.log('PostgreSQL connection pool closed.');
                    if (redis_1.redisClient.isOpen) {
                        await redis_1.redisClient.quit();
                        console.log('Redis client closed.');
                    }
                    process.exit(0);
                }
                catch (shutdownErr) {
                    console.error('Error during database/cache disconnection:', shutdownErr);
                    process.exit(1);
                }
            });
        };
        process.on('SIGINT', gracefulShutdown);
        process.on('SIGTERM', gracefulShutdown);
    }
    catch (error) {
        console.error('User Service failed to start:', error);
        process.exit(1);
    }
}
main();
