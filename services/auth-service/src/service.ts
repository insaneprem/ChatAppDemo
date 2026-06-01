import { ServerUnaryCall, sendUnaryData, status } from '@grpc/grpc-js';
import { GrpcError, BadRequestError, ConflictError, UnauthorizedError, NotFoundError } from '@chatly/shared';
import { pool } from './db';
import { hashPassword, comparePassword } from './utils/hash';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken, verifyAccessToken } from './utils/jwt';

// Typings for gRPC requests/responses
interface RegisterRequest {
  phone: string;
  password?: string;
  displayName: string;
}

interface LoginRequest {
  phone: string;
  password?: string;
}

interface GoogleAuthRequest {
  code: string;
}

interface ValidateTokenRequest {
  token: string;
}

interface RefreshTokenRequest {
  refreshToken: string;
}

export const authServiceHandlers = {
  register: async (call: ServerUnaryCall<RegisterRequest, any>, callback: sendUnaryData<any>) => {
    const { phone, password, displayName } = call.request;

    if (!phone || !password || !displayName) {
      return callback(GrpcError.fromError(new BadRequestError('Phone, password, and display name are required')));
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Check if user already exists
      const userCheck = await client.query('SELECT id FROM users WHERE phone = $1', [phone]);
      if (userCheck.rows.length > 0) {
        throw new ConflictError('A user with this phone number already exists');
      }

      // Create user
      const userRes = await client.query(
        'INSERT INTO users (phone, display_name) VALUES ($1, $2) RETURNING id, phone, display_name, email, avatar_url',
        [phone, displayName]
      );
      const user = userRes.rows[0];

      // Hash password and store credentials
      const passwordHash = await hashPassword(password);
      await client.query('INSERT INTO credentials (user_id, password_hash) VALUES ($1, $2)', [user.id, passwordHash]);

      // Generate tokens
      const tokenPayload = { userId: user.id, phone: user.phone, email: user.email || undefined };
      const accessToken = generateAccessToken(tokenPayload);
      const refreshToken = generateRefreshToken(tokenPayload);

      // Save refresh token
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days from now
      await client.query(
        'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
        [user.id, refreshToken, expiresAt]
      );

      await client.query('COMMIT');

      callback(null, {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          phone: user.phone,
          email: user.email || '',
          displayName: user.display_name,
          avatarUrl: user.avatar_url || '',
        },
      });
    } catch (error) {
      await client.query('ROLLBACK');
      callback(GrpcError.fromError(error));
    } finally {
      client.release();
    }
  },

  login: async (call: ServerUnaryCall<LoginRequest, any>, callback: sendUnaryData<any>) => {
    const { phone, password } = call.request;

    if (!phone || !password) {
      return callback(GrpcError.fromError(new BadRequestError('Phone and password are required')));
    }

    try {
      // Find user and their password hash
      const userRes = await pool.query(
        `SELECT u.id, u.phone, u.display_name, u.email, u.avatar_url, c.password_hash 
         FROM users u 
         JOIN credentials c ON u.id = c.user_id 
         WHERE u.phone = $1`,
        [phone]
      );

      if (userRes.rows.length === 0) {
        throw new UnauthorizedError('Invalid phone number or password');
      }

      const user = userRes.rows[0];

      // Verify password
      const passwordMatches = await comparePassword(password, user.password_hash);
      if (!passwordMatches) {
        throw new UnauthorizedError('Invalid phone number or password');
      }

      // Generate tokens
      const tokenPayload = { userId: user.id, phone: user.phone, email: user.email || undefined };
      const accessToken = generateAccessToken(tokenPayload);
      const refreshToken = generateRefreshToken(tokenPayload);

      // Save refresh token in DB
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);
      await pool.query(
        'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
        [user.id, refreshToken, expiresAt]
      );

      callback(null, {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          phone: user.phone,
          email: user.email || '',
          displayName: user.display_name,
          avatarUrl: user.avatar_url || '',
        },
      });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  googleAuth: async (call: ServerUnaryCall<GoogleAuthRequest, any>, callback: sendUnaryData<any>) => {
    const { code } = call.request;

    if (!code) {
      return callback(GrpcError.fromError(new BadRequestError('Authorization code is required')));
    }

    // Mock Google exchange/login for easy integration on free tier
    try {
      console.log(`Exchanging Google Auth code: ${code}`);
      const mockGoogleEmail = `google_user_${Math.floor(Math.random() * 10000)}@gmail.com`;
      const mockPhone = `+1555${Math.floor(1000000 + Math.random() * 9000000)}`;
      const displayName = 'Google User';

      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Upsert user based on email (or check if user already exists)
        let user;
        const userCheck = await client.query('SELECT id, phone, display_name, email, avatar_url FROM users WHERE email = $1', [mockGoogleEmail]);
        
        if (userCheck.rows.length > 0) {
          user = userCheck.rows[0];
        } else {
          const userRes = await client.query(
            'INSERT INTO users (phone, email, display_name, avatar_url) VALUES ($1, $2, $3, $4) RETURNING id, phone, display_name, email, avatar_url',
            [mockPhone, mockGoogleEmail, displayName, 'https://lh3.googleusercontent.com/a/default-user']
          );
          user = userRes.rows[0];
          // Set mock password for consistency
          const passwordHash = await hashPassword('google_oauth_bypass_secret');
          await client.query('INSERT INTO credentials (user_id, password_hash) VALUES ($1, $2)', [user.id, passwordHash]);
        }

        const tokenPayload = { userId: user.id, phone: user.phone, email: user.email };
        const accessToken = generateAccessToken(tokenPayload);
        const refreshToken = generateRefreshToken(tokenPayload);

        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7);
        await client.query(
          'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
          [user.id, refreshToken, expiresAt]
        );

        await client.query('COMMIT');

        callback(null, {
          accessToken,
          refreshToken,
          user: {
            id: user.id,
            phone: user.phone,
            email: user.email || '',
            displayName: user.display_name,
            avatarUrl: user.avatar_url || '',
          },
        });
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  validateToken: async (call: ServerUnaryCall<ValidateTokenRequest, any>, callback: sendUnaryData<any>) => {
    const { token } = call.request;

    if (!token) {
      return callback(GrpcError.fromError(new BadRequestError('Token is required')));
    }

    try {
      const payload = verifyAccessToken(token);
      callback(null, {
        valid: true,
        userId: payload.userId,
        email: payload.email || '',
      });
    } catch (error) {
      // Instead of failing the RPC completely, return valid = false, which is much more resilient
      callback(null, {
        valid: false,
        userId: '',
        email: '',
      });
    }
  },

  refreshToken: async (call: ServerUnaryCall<RefreshTokenRequest, any>, callback: sendUnaryData<any>) => {
    const { refreshToken } = call.request;

    if (!refreshToken) {
      return callback(GrpcError.fromError(new BadRequestError('Refresh token is required')));
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Verify token signature first
      const payload = verifyRefreshToken(refreshToken);

      // Check if refresh token is in DB, matches user, and is not revoked/expired
      const tokenRes = await client.query(
        'SELECT id, revoked, expires_at FROM refresh_tokens WHERE user_id = $1 AND token_hash = $2',
        [payload.userId, refreshToken]
      );

      if (tokenRes.rows.length === 0) {
        throw new UnauthorizedError('Invalid refresh token');
      }

      const tokenData = tokenRes.rows[0];

      if (tokenData.revoked) {
        // Refresh token reuse detected (security risk): revoke all active tokens for this user!
        await client.query('UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = $1', [payload.userId]);
        await client.query('COMMIT');
        throw new UnauthorizedError('Compromised token. Access denied and session terminated');
      }

      if (new Date(tokenData.expires_at) < new Date()) {
        throw new UnauthorizedError('Refresh token expired');
      }

      // Fetch user profile
      const userRes = await client.query(
        'SELECT id, phone, display_name, email, avatar_url FROM users WHERE id = $1',
        [payload.userId]
      );

      if (userRes.rows.length === 0) {
        throw new NotFoundError('User not found');
      }

      const user = userRes.rows[0];

      // Refresh Token Rotation: Revoke current token, issue new ones
      await client.query('UPDATE refresh_tokens SET revoked = TRUE WHERE id = $1', [tokenData.id]);

      const tokenPayload = { userId: user.id, phone: user.phone, email: user.email || undefined };
      const newAccessToken = generateAccessToken(tokenPayload);
      const newRefreshToken = generateRefreshToken(tokenPayload);

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);
      await client.query(
        'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
        [user.id, newRefreshToken, expiresAt]
      );

      await client.query('COMMIT');

      callback(null, {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        user: {
          id: user.id,
          phone: user.phone,
          email: user.email || '',
          displayName: user.display_name,
          avatarUrl: user.avatar_url || '',
        },
      });
    } catch (error) {
      await client.query('ROLLBACK');
      callback(GrpcError.fromError(error));
    } finally {
      client.release();
    }
  },
};
