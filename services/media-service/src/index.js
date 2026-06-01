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
const multer_1 = __importDefault(require("multer"));
const config_1 = require("./config");
const adapters_1 = require("./adapters");
async function main() {
    try {
        const app = (0, express_1.default)();
        const server = http.createServer(app);
        app.use((0, cors_1.default)());
        app.use(express_1.default.json());
        // 1. Static route to serve locally uploaded files
        app.use('/uploads', express_1.default.static(config_1.config.local.uploadDir));
        console.log(`[Media Server] Serving static uploads from ${config_1.config.local.uploadDir} on /uploads`);
        // 2. Health check route
        app.get('/health', (req, res) => {
            res.status(200).json({ status: 'healthy', timestamp: new Date().toISOString() });
        });
        // 3. Configure multer memory storage
        const upload = (0, multer_1.default)({
            storage: multer_1.default.memoryStorage(),
            limits: {
                fileSize: 50 * 1024 * 1024, // 50MB file size limit
            },
        });
        // 4. REST Endpoint: Upload media files
        app.post('/api/media/upload', upload.single('file'), async (req, res) => {
            if (!req.file) {
                return res.status(400).json({ error: 'No file uploaded under form-data key "file"' });
            }
            try {
                const file = req.file;
                // Resolve storage adapter via Factory
                const adapter = adapters_1.StorageFactory.getAdapter();
                // Upload file stream/buffer
                const mediaUrl = await adapter.upload(file.buffer, file.originalname, file.mimetype);
                res.status(201).json({
                    url: mediaUrl,
                    fileName: file.originalname,
                    mimeType: file.mimetype,
                    size: file.size,
                });
            }
            catch (err) {
                console.error('[Media Endpoint] File upload failed:', err);
                res.status(500).json({ error: err.message || 'Failed to upload media file' });
            }
        });
        // 5. Start HTTP server
        server.listen(config_1.config.port, '0.0.0.0', () => {
            console.log(`Media Service is running on http://0.0.0.0:${config_1.config.port}`);
            console.log(`REST Upload endpoint: http://0.0.0.0:${config_1.config.port}/api/media/upload`);
        });
        // 6. Handle graceful shutdown
        const gracefulShutdown = () => {
            console.log('Shutting down Media Service gracefully...');
            server.close(() => {
                console.log('HTTP Media server closed.');
                process.exit(0);
            });
        };
        process.on('SIGINT', gracefulShutdown);
        process.on('SIGTERM', gracefulShutdown);
    }
    catch (error) {
        console.error('Media Service failed to start:', error);
        process.exit(1);
    }
}
main();
