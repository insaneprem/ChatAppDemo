import { Router, Response } from 'express';
import { messageClient } from '../grpc-clients';
import { promisifyGrpc, handleHttpError } from '../utils';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Apply auth middleware to all messaging routes
router.use(authMiddleware as any);

// Global search across all conversations for the authenticated user
router.get('/search', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  const { q, limit = 50, offset = 0 } = req.query;

  if (!q || (q as string).trim() === '') {
    return res.status(400).json({ error: 'Search query "q" is required' });
  }

  try {
    const response = await promisifyGrpc<any, any>(
      messageClient.getMessages.bind(messageClient),
      {
        conversationId: '',  // Empty conversationId = global search
        userId,
        limit: parseInt(limit as string, 10),
        offset: parseInt(offset as string, 10),
        query: q as string,
      }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Get conversation list for current user
router.get('/conversations', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  const { limit = 20, offset = 0 } = req.query;

  try {
    const response = await promisifyGrpc<any, any>(
      messageClient.getConversations.bind(messageClient),
      {
        userId,
        limit: parseInt(limit as string, 10),
        offset: parseInt(offset as string, 10),
      }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Get message history in a conversation (supports search query q)
router.get('/:conversationId', async (req: AuthenticatedRequest, res: Response) => {
  const { conversationId } = req.params;
  const { limit = 50, offset = 0, q = '' } = req.query;

  try {
    const response = await promisifyGrpc<any, any>(
      messageClient.getMessages.bind(messageClient),
      {
        conversationId,
        limit: parseInt(limit as string, 10),
        offset: parseInt(offset as string, 10),
        query: q as string,
      }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Send a REST-based message (e.g. for fallback or file upload paths)
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const senderId = req.user?.userId;
  const { receiverId, content, type, replyToId, mediaUrl, conversationId } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      messageClient.sendMessage.bind(messageClient),
      {
        senderId,
        receiverId,
        content,
        type,
        replyToId,
        mediaUrl,
        conversationId,
      }
    );
    res.status(201).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Edit a message
router.put('/:messageId', async (req: AuthenticatedRequest, res: Response) => {
  const senderId = req.user?.userId;
  const { messageId } = req.params;
  const { content } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      messageClient.editMessage.bind(messageClient),
      {
        messageId,
        senderId,
        newContent: content,
      }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Soft-delete a message
router.delete('/:messageId', async (req: AuthenticatedRequest, res: Response) => {
  const senderId = req.user?.userId;
  const { messageId } = req.params;

  try {
    const response = await promisifyGrpc<any, any>(
      messageClient.deleteMessage.bind(messageClient),
      {
        messageId,
        senderId,
      }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Mark message as read
router.post('/:messageId/read', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  const { messageId } = req.params;

  try {
    const response = await promisifyGrpc<any, any>(
      messageClient.updateMessageStatus.bind(messageClient),
      {
        messageId,
        status: 'READ',
        userId,
      }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// React to a message (ADD or REMOVE emoji reaction)
router.post('/:messageId/react', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  const { messageId } = req.params;
  const { emoji, action = 'ADD' } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      messageClient.reactMessage.bind(messageClient),
      {
        messageId,
        userId,
        emoji,
        action,
      }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

export const messageRoutes = router;
