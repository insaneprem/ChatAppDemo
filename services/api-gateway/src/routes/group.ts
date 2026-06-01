import { Router, Response } from 'express';
import { chatClient } from '../grpc-clients';
import { promisifyGrpc, handleHttpError } from '../utils';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Apply auth middleware to all group/chat routes
router.use(authMiddleware as any);

// Create a group
router.post('/', async (req: AuthenticatedRequest, res: Response) => {
  const creatorId = req.user?.userId;
  const { name, memberIds, avatarUrl, description } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      chatClient.createGroup.bind(chatClient),
      { name, creatorId, memberIds, avatarUrl, description }
    );
    res.status(201).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Get group details
router.get('/:groupId', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  const { groupId } = req.params;

  try {
    const response = await promisifyGrpc<any, any>(
      chatClient.getGroup.bind(chatClient),
      { groupId, userId }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Update group details
router.put('/:groupId', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  const { groupId } = req.params;
  const { name, avatarUrl, description } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      chatClient.updateGroup.bind(chatClient),
      { groupId, userId, name, avatarUrl, description }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Add member to group
router.post('/:groupId/members', async (req: AuthenticatedRequest, res: Response) => {
  const adminId = req.user?.userId;
  const { groupId } = req.params;
  const { memberId } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      chatClient.addMember.bind(chatClient),
      { groupId, adminId, memberId }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Remove member from group
router.delete('/:groupId/members/:memberId', async (req: AuthenticatedRequest, res: Response) => {
  const adminId = req.user?.userId;
  const { groupId, memberId } = req.params;

  try {
    const response = await promisifyGrpc<any, any>(
      chatClient.removeMember.bind(chatClient),
      { groupId, adminId, memberId }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Leave a group
router.post('/:groupId/leave', async (req: AuthenticatedRequest, res: Response) => {
  const memberId = req.user?.userId;
  const { groupId } = req.params;

  try {
    await promisifyGrpc<any, any>(
      chatClient.leaveGroup.bind(chatClient),
      { groupId, memberId }
    );
    res.status(200).json({ success: true, message: 'Left the group' });
  } catch (error) {
    handleHttpError(res, error);
  }
});

export const groupRoutes = router;
