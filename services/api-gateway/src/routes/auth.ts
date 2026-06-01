import { Router } from 'express';
import { authClient } from '../grpc-clients';
import { promisifyGrpc, handleHttpError } from '../utils';

const router = Router();

// Register a new user
router.post('/register', async (req, res) => {
  const { phone, password, displayName } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      authClient.register.bind(authClient),
      { phone, password, displayName }
    );
    res.status(201).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Login a user
router.post('/login', async (req, res) => {
  const { phone, password } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      authClient.login.bind(authClient),
      { phone, password }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Google OAuth exchange / login
router.post('/google', async (req, res) => {
  const { code } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      authClient.googleAuth.bind(authClient),
      { code }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

// Refresh authentication token
router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;

  try {
    const response = await promisifyGrpc<any, any>(
      authClient.refreshToken.bind(authClient),
      { refreshToken }
    );
    res.status(200).json(response);
  } catch (error) {
    handleHttpError(res, error);
  }
});

export const authRoutes = router;
