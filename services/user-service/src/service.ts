import { ServerUnaryCall, sendUnaryData } from '@grpc/grpc-js';
import { GrpcError, BadRequestError, NotFoundError } from '@chatly/shared';
import { pool } from './db';
import { redisClient } from './redis';
import { config } from './config';

interface GetProfileRequest {
  userId: string;
}

interface UpdateProfileRequest {
  userId: string;
  displayName?: string;
  avatarUrl?: string;
  bio?: string;
}

interface SearchUsersRequest {
  query: string;
}

interface ContactRequest {
  userId: string;
  contactId: string;
}

interface GetContactsRequest {
  userId: string;
}

export const userServiceHandlers = {
  getProfile: async (call: ServerUnaryCall<GetProfileRequest, any>, callback: sendUnaryData<any>) => {
    const { userId } = call.request;

    if (!userId) {
      return callback(GrpcError.fromError(new BadRequestError('User ID is required')));
    }

    const cacheKey = `user:profile:${userId}`;

    try {
      // 1. Try fetching from Redis cache
      if (redisClient.isOpen) {
        try {
          const cachedProfile = await redisClient.get(cacheKey);
          if (cachedProfile) {
            const parsed = JSON.parse(cachedProfile);
            return callback(null, parsed);
          }
        } catch (cacheErr) {
          console.warn('Redis cache get failed, falling back to PostgreSQL:', cacheErr);
        }
      }

      // 2. Fetch from PostgreSQL
      const userRes = await pool.query(
        'SELECT id, phone, email, display_name, avatar_url, bio FROM users WHERE id = $1',
        [userId]
      );

      if (userRes.rows.length === 0) {
        throw new NotFoundError('User profile not found');
      }

      const user = userRes.rows[0];
      const profile = {
        id: user.id,
        phone: user.phone,
        email: user.email || '',
        displayName: user.display_name,
        avatarUrl: user.avatar_url || '',
        bio: user.bio || '',
      };

      // 3. Store in Redis cache asynchronously
      if (redisClient.isOpen) {
        try {
          await redisClient.setEx(cacheKey, config.cacheExpirySeconds, JSON.stringify(profile));
        } catch (cacheErr) {
          console.warn('Redis cache set failed:', cacheErr);
        }
      }

      callback(null, profile);
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  updateProfile: async (call: ServerUnaryCall<UpdateProfileRequest, any>, callback: sendUnaryData<any>) => {
    const { userId, displayName, avatarUrl, bio } = call.request;

    if (!userId) {
      return callback(GrpcError.fromError(new BadRequestError('User ID is required')));
    }

    try {
      // Fetch current profile to handle partial updates
      const currentRes = await pool.query(
        'SELECT display_name, avatar_url, bio FROM users WHERE id = $1',
        [userId]
      );

      if (currentRes.rows.length === 0) {
        throw new NotFoundError('User profile not found');
      }

      const current = currentRes.rows[0];
      const finalDisplayName = displayName !== undefined ? displayName : current.display_name;
      const finalAvatarUrl = avatarUrl !== undefined ? avatarUrl : current.avatar_url;
      const finalBio = bio !== undefined ? bio : current.bio;

      // Update in PostgreSQL
      const updateRes = await pool.query(
        `UPDATE users 
         SET display_name = $1, avatar_url = $2, bio = $3, updated_at = CURRENT_TIMESTAMP 
         WHERE id = $4 
         RETURNING id, phone, email, display_name, avatar_url, bio`,
        [finalDisplayName, finalAvatarUrl, finalBio, userId]
      );

      const user = updateRes.rows[0];
      const updatedProfile = {
        id: user.id,
        phone: user.phone,
        email: user.email || '',
        displayName: user.display_name,
        avatarUrl: user.avatar_url || '',
        bio: user.bio || '',
      };

      // Cache Invalidation in Redis
      const cacheKey = `user:profile:${userId}`;
      if (redisClient.isOpen) {
        try {
          await redisClient.setEx(cacheKey, config.cacheExpirySeconds, JSON.stringify(updatedProfile));
        } catch (cacheErr) {
          console.warn('Redis cache update failed:', cacheErr);
        }
      }

      callback(null, updatedProfile);
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  searchUsers: async (call: ServerUnaryCall<SearchUsersRequest, any>, callback: sendUnaryData<any>) => {
    const { query } = call.request;

    if (!query) {
      return callback(GrpcError.fromError(new BadRequestError('Search query is required')));
    }

    try {
      const searchPattern = `%${query}%`;
      const usersRes = await pool.query(
        `SELECT id, phone, email, display_name, avatar_url, bio 
         FROM users 
         WHERE display_name ILIKE $1 OR phone ILIKE $1 OR email ILIKE $1 
         LIMIT 20`,
        [searchPattern]
      );

      const users = usersRes.rows.map((user) => ({
        id: user.id,
        phone: user.phone,
        email: user.email || '',
        displayName: user.display_name,
        avatarUrl: user.avatar_url || '',
        bio: user.bio || '',
      }));

      callback(null, { users });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  addContact: async (call: ServerUnaryCall<ContactRequest, any>, callback: sendUnaryData<any>) => {
    const { userId, contactId } = call.request;

    if (!userId || !contactId) {
      return callback(GrpcError.fromError(new BadRequestError('User ID and Contact ID are required')));
    }

    if (userId === contactId) {
      return callback(GrpcError.fromError(new BadRequestError('Users cannot add themselves as a contact')));
    }

    try {
      // Check if contact exists
      const contactCheck = await pool.query('SELECT id FROM users WHERE id = $1', [contactId]);
      if (contactCheck.rows.length === 0) {
        throw new NotFoundError('Contact user not found');
      }

      // Add/update contact record
      await pool.query(
        `INSERT INTO contacts (user_id, contact_id, status) 
         VALUES ($1, $2, 'ACTIVE') 
         ON CONFLICT (user_id, contact_id) 
         DO UPDATE SET status = 'ACTIVE'`,
        [userId, contactId]
      );

      callback(null, {
        success: true,
        message: 'Contact added successfully',
      });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  blockContact: async (call: ServerUnaryCall<ContactRequest, any>, callback: sendUnaryData<any>) => {
    const { userId, contactId } = call.request;

    if (!userId || !contactId) {
      return callback(GrpcError.fromError(new BadRequestError('User ID and Contact ID are required')));
    }

    try {
      // Add or update blocking status
      await pool.query(
        `INSERT INTO contacts (user_id, contact_id, status) 
         VALUES ($1, $2, 'BLOCKED') 
         ON CONFLICT (user_id, contact_id) 
         DO UPDATE SET status = 'BLOCKED'`,
        [userId, contactId]
      );

      callback(null, {
        success: true,
        message: 'Contact blocked successfully',
      });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  unblockContact: async (call: ServerUnaryCall<ContactRequest, any>, callback: sendUnaryData<any>) => {
    const { userId, contactId } = call.request;

    if (!userId || !contactId) {
      return callback(GrpcError.fromError(new BadRequestError('User ID and Contact ID are required')));
    }

    try {
      // Delete the blocking relationship or set to active. Deleting it is highly standard for unblocking
      const deleteRes = await pool.query(
        "DELETE FROM contacts WHERE user_id = $1 AND contact_id = $2 AND status = 'BLOCKED'",
        [userId, contactId]
      );

      if (deleteRes.rowCount === 0) {
        throw new BadRequestError('Relationship not blocked or does not exist');
      }

      callback(null, {
        success: true,
        message: 'Contact unblocked successfully',
      });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  getContacts: async (call: ServerUnaryCall<GetContactsRequest, any>, callback: sendUnaryData<any>) => {
    const { userId } = call.request;

    if (!userId) {
      return callback(GrpcError.fromError(new BadRequestError('User ID is required')));
    }

    try {
      const contactsRes = await pool.query(
        `SELECT u.id, u.phone, u.email, u.display_name, u.avatar_url, u.bio 
         FROM contacts c 
         JOIN users u ON c.contact_id = u.id 
         WHERE c.user_id = $1 AND c.status = 'ACTIVE'`,
        [userId]
      );

      const contacts = contactsRes.rows.map((user) => ({
        id: user.id,
        phone: user.phone,
        email: user.email || '',
        displayName: user.display_name,
        avatarUrl: user.avatar_url || '',
        bio: user.bio || '',
      }));

      callback(null, { contacts });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },
};
