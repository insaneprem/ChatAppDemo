import { Router, Response } from 'express';
import { userClient } from '../grpc-clients';
import { promisifyGrpc, handleHttpError } from '../utils';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

// Apply auth middleware to all user routes
router.use(authMiddleware as any);

// Get current user's profile
router.get('/profile', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;

  try {
    const response = await promisifyGrpc<any, any>(
      userClient.getProfile.bind(userClient),
      { userId }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Get a specific user's profile
router.get('/profile/:userId', async (req: AuthenticatedRequest, res: Response) => {
  const { userId } = req.params;

  try {
    const response = await promisifyGrpc<any, any>(
      userClient.getProfile.bind(userClient),
      { userId }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Update current user's profile
router.put('/profile', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  const { displayName, avatarUrl, bio } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      userClient.updateProfile.bind(userClient),
      { userId, displayName, avatarUrl, bio }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Search users by display name, phone, or email
router.get('/search', async (req: AuthenticatedRequest, res: Response) => {
  const { q } = req.query;

  try {
    const response = await promisifyGrpc<any, any>(
      userClient.searchUsers.bind(userClient),
      { query: q as string }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Get contacts of current user
router.get('/contacts', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;

  try {
    const response = await promisifyGrpc<any, any>(
      userClient.getContacts.bind(userClient),
      { userId }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Add a contact
router.post('/contacts', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  const { contactId } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      userClient.addContact.bind(userClient),
      { userId, contactId }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Block a contact
router.post('/contacts/block', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  const { contactId } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      userClient.blockContact.bind(userClient),
      { userId, contactId }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Unblock a contact
router.post('/contacts/unblock', async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.userId;
  const { contactId } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      userClient.unblockContact.bind(userClient),
      { userId, contactId }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

export const userRoutes = router;
