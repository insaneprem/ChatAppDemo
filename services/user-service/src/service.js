"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userServiceHandlers = void 0;
const shared_1 = require("@chatly/shared");
const db_1 = require("./db");
const redis_1 = require("./redis");
const config_1 = require("./config");
exports.userServiceHandlers = {
    getProfile: async (call, callback) => {
        const { userId } = call.request;
        if (!userId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('User ID is required')));
        }
        const cacheKey = `user:profile:${userId}`;
        try {
            // 1. Try fetching from Redis cache
            if (redis_1.redisClient.isOpen) {
                try {
                    const cachedProfile = await redis_1.redisClient.get(cacheKey);
                    if (cachedProfile) {
                        const parsed = JSON.parse(cachedProfile);
                        return callback(null, parsed);
                    }
                }
                catch (cacheErr) {
                    console.warn('Redis cache get failed, falling back to PostgreSQL:', cacheErr);
                }
            }
            // 2. Fetch from PostgreSQL
            const userRes = await db_1.pool.query('SELECT id, phone, email, display_name, avatar_url, bio FROM users WHERE id = $1', [userId]);
            if (userRes.rows.length === 0) {
                throw new shared_1.NotFoundError('User profile not found');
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
            if (redis_1.redisClient.isOpen) {
                try {
                    await redis_1.redisClient.setEx(cacheKey, config_1.config.cacheExpirySeconds, JSON.stringify(profile));
                }
                catch (cacheErr) {
                    console.warn('Redis cache set failed:', cacheErr);
                }
            }
            callback(null, profile);
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    updateProfile: async (call, callback) => {
        const { userId, displayName, avatarUrl, bio } = call.request;
        if (!userId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('User ID is required')));
        }
        try {
            // Fetch current profile to handle partial updates
            const currentRes = await db_1.pool.query('SELECT display_name, avatar_url, bio FROM users WHERE id = $1', [userId]);
            if (currentRes.rows.length === 0) {
                throw new shared_1.NotFoundError('User profile not found');
            }
            const current = currentRes.rows[0];
            const finalDisplayName = displayName !== undefined ? displayName : current.display_name;
            const finalAvatarUrl = avatarUrl !== undefined ? avatarUrl : current.avatar_url;
            const finalBio = bio !== undefined ? bio : current.bio;
            // Update in PostgreSQL
            const updateRes = await db_1.pool.query(`UPDATE users 
         SET display_name = $1, avatar_url = $2, bio = $3, updated_at = CURRENT_TIMESTAMP 
         WHERE id = $4 
         RETURNING id, phone, email, display_name, avatar_url, bio`, [finalDisplayName, finalAvatarUrl, finalBio, userId]);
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
            if (redis_1.redisClient.isOpen) {
                try {
                    await redis_1.redisClient.setEx(cacheKey, config_1.config.cacheExpirySeconds, JSON.stringify(updatedProfile));
                }
                catch (cacheErr) {
                    console.warn('Redis cache update failed:', cacheErr);
                }
            }
            callback(null, updatedProfile);
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    searchUsers: async (call, callback) => {
        const { query } = call.request;
        if (!query) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Search query is required')));
        }
        try {
            const searchPattern = `%${query}%`;
            const usersRes = await db_1.pool.query(`SELECT id, phone, email, display_name, avatar_url, bio 
         FROM users 
         WHERE display_name ILIKE $1 OR phone ILIKE $1 OR email ILIKE $1 
         LIMIT 20`, [searchPattern]);
            const users = usersRes.rows.map((user) => ({
                id: user.id,
                phone: user.phone,
                email: user.email || '',
                displayName: user.display_name,
                avatarUrl: user.avatar_url || '',
                bio: user.bio || '',
            }));
            callback(null, { users });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    addContact: async (call, callback) => {
        const { userId, contactId } = call.request;
        if (!userId || !contactId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('User ID and Contact ID are required')));
        }
        if (userId === contactId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Users cannot add themselves as a contact')));
        }
        try {
            // Check if contact exists
            const contactCheck = await db_1.pool.query('SELECT id FROM users WHERE id = $1', [contactId]);
            if (contactCheck.rows.length === 0) {
                throw new shared_1.NotFoundError('Contact user not found');
            }
            // Add/update contact record
            await db_1.pool.query(`INSERT INTO contacts (user_id, contact_id, status) 
         VALUES ($1, $2, 'ACTIVE') 
         ON CONFLICT (user_id, contact_id) 
         DO UPDATE SET status = 'ACTIVE'`, [userId, contactId]);
            callback(null, {
                success: true,
                message: 'Contact added successfully',
            });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    blockContact: async (call, callback) => {
        const { userId, contactId } = call.request;
        if (!userId || !contactId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('User ID and Contact ID are required')));
        }
        try {
            // Add or update blocking status
            await db_1.pool.query(`INSERT INTO contacts (user_id, contact_id, status) 
         VALUES ($1, $2, 'BLOCKED') 
         ON CONFLICT (user_id, contact_id) 
         DO UPDATE SET status = 'BLOCKED'`, [userId, contactId]);
            callback(null, {
                success: true,
                message: 'Contact blocked successfully',
            });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    unblockContact: async (call, callback) => {
        const { userId, contactId } = call.request;
        if (!userId || !contactId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('User ID and Contact ID are required')));
        }
        try {
            // Delete the blocking relationship or set to active. Deleting it is highly standard for unblocking
            const deleteRes = await db_1.pool.query("DELETE FROM contacts WHERE user_id = $1 AND contact_id = $2 AND status = 'BLOCKED'", [userId, contactId]);
            if (deleteRes.rowCount === 0) {
                throw new shared_1.BadRequestError('Relationship not blocked or does not exist');
            }
            callback(null, {
                success: true,
                message: 'Contact unblocked successfully',
            });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    getContacts: async (call, callback) => {
        const { userId } = call.request;
        if (!userId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('User ID is required')));
        }
        try {
            const contactsRes = await db_1.pool.query(`SELECT u.id, u.phone, u.email, u.display_name, u.avatar_url, u.bio 
         FROM contacts c 
         JOIN users u ON c.contact_id = u.id 
         WHERE c.user_id = $1 AND c.status = 'ACTIVE'`, [userId]);
            const contacts = contactsRes.rows.map((user) => ({
                id: user.id,
                phone: user.phone,
                email: user.email || '',
                displayName: user.display_name,
                avatarUrl: user.avatar_url || '',
                bio: user.bio || '',
            }));
            callback(null, { contacts });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
};
