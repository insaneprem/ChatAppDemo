import * as http from 'http';
import * as path from 'path';
import express, { Request, Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import { config } from './config';
import { StorageFactory } from './adapters';
import { BadRequestError } from '@chatly/shared';

async function main() {
  try {
    const app = express();
    const server = http.createServer(app);

    app.use(cors());
    app.use(express.json());

    // 1. Static route to serve locally uploaded files
    app.use('/uploads', express.static(config.local.uploadDir));
    console.log(`[Media Server] Serving static uploads from ${config.local.uploadDir} on /uploads`);

    // 2. Health check route
    app.get('/health', (req: Request, res: Response) => {
      res.status(200).json({ status: 'healthy', timestamp: new Date().toISOString() });
    });

    // 3. Configure multer memory storage
    const upload = multer({
      storage: multer.memoryStorage(),
      limits: {
        fileSize: 50 * 1024 * 1024, // 50MB file size limit
      },
    });

    // 4. REST Endpoint: Upload media files
    app.post('/api/media/upload', upload.single('file'), async (req: Request, res: Response) => {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded under form-data key "file"' });
      }

      try {
        const file = req.file;
        
        // Resolve storage adapter via Factory
        const adapter = StorageFactory.getAdapter();
        
        // Upload file stream/buffer
        const mediaUrl = await adapter.upload(file.buffer, file.originalname, file.mimetype);

        res.status(201).json({
          url: mediaUrl,
          fileName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
        });
      } catch (err: any) {
        console.error('[Media Endpoint] File upload failed:', err);
        res.status(500).json({ error: err.message || 'Failed to upload media file' });
      }
    });

    // 5. Start HTTP server
    server.listen(config.port, '0.0.0.0', () => {
      console.log(`Media Service is running on http://0.0.0.0:${config.port}`);
      console.log(`REST Upload endpoint: http://0.0.0.0:${config.port}/api/media/upload`);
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

  } catch (error) {
    console.error('Media Service failed to start:', error);
    process.exit(1);
  }
}

main();
