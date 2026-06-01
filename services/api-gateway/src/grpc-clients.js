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
exports.presenceClient = exports.messageClient = exports.userClient = exports.authClient = void 0;
const grpc = __importStar(require("@grpc/grpc-js"));
const proto_1 = require("@chatly/proto");
const config_1 = require("./config");
// Load proto definitions dynamically
const authProto = (0, proto_1.loadProto)(proto_1.PROTO_PATHS.auth).chatly.auth;
const userProto = (0, proto_1.loadProto)(proto_1.PROTO_PATHS.user).chatly.user;
const messageProto = (0, proto_1.loadProto)(proto_1.PROTO_PATHS.message).chatly.message;
const presenceProto = (0, proto_1.loadProto)(proto_1.PROTO_PATHS.presence).chatly.presence;
// Export instantiated gRPC clients connecting to their respective ports
exports.authClient = new authProto.AuthService(config_1.config.services.auth, grpc.credentials.createInsecure());
exports.userClient = new userProto.UserService(config_1.config.services.user, grpc.credentials.createInsecure());
exports.messageClient = new messageProto.MessageService(config_1.config.services.message, grpc.credentials.createInsecure());
exports.presenceClient = new presenceProto.PresenceService(config_1.config.services.presence, grpc.credentials.createInsecure());
