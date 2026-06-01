"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.presenceServiceHandlers = void 0;
const shared_1 = require("@chatly/shared");
const redis_1 = require("./redis");
const config_1 = require("./config");
const kafka_1 = require("./kafka");
function toProtoTimestamp(date) {
    const time = date.getTime();
    return {
        seconds: Math.floor(time / 1000),
        nanos: (time % 1000) * 1e6,
    };
}
exports.presenceServiceHandlers = {
    setOnline: async (call, callback) => {
        const { userId, clientId = 'default' } = call.request;
        if (!userId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('User ID is required')));
        }
        try {
            const deviceSetKey = `user:devices:${userId}`;
            const devicePresenceKey = `user:presence:${userId}:${clientId}`;
            const lastSeenKey = `user:lastseen:${userId}`;
            // Check if user was previously offline (no active devices in the set)
            const activeDevices = await redis_1.redisClient.sMembers(deviceSetKey);
            const isFirstDevice = activeDevices.length === 0;
            // Add device to active set and set TTL on device presence
            await redis_1.redisClient.sAdd(deviceSetKey, clientId);
            await redis_1.redisClient.setEx(devicePresenceKey, config_1.config.heartbeatTtlSeconds, 'online');
            const now = new Date();
            await redis_1.redisClient.set(lastSeenKey, now.toISOString());
            // If user just transitioned to online, publish event
            if (isFirstDevice) {
                await (0, kafka_1.publishPresenceEvent)('PRESENCE_CHANGED', {
                    userId,
                    online: true,
                    timestamp: now.toISOString(),
                    clientIds: [clientId],
                });
            }
            callback(null, {});
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    setOffline: async (call, callback) => {
        const { userId, clientId = 'default' } = call.request;
        if (!userId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('User ID is required')));
        }
        try {
            const deviceSetKey = `user:devices:${userId}`;
            const devicePresenceKey = `user:presence:${userId}:${clientId}`;
            const lastSeenKey = `user:lastseen:${userId}`;
            // Remove device from active set and delete device presence key
            await redis_1.redisClient.sRem(deviceSetKey, clientId);
            await redis_1.redisClient.del(devicePresenceKey);
            // Check remaining active devices
            const remainingDevices = await redis_1.redisClient.sMembers(deviceSetKey);
            // Double check their keys in case some expired naturally but are still in the SSET
            const activeDevices = [];
            for (const device of remainingDevices) {
                const active = await redis_1.redisClient.get(`user:presence:${userId}:${device}`);
                if (active) {
                    activeDevices.push(device);
                }
                else {
                    // Clean up expired device from the set
                    await redis_1.redisClient.sRem(deviceSetKey, device);
                }
            }
            const now = new Date();
            await redis_1.redisClient.set(lastSeenKey, now.toISOString());
            // If no active devices remain, the user is offline
            if (activeDevices.length === 0) {
                await (0, kafka_1.publishPresenceEvent)('PRESENCE_CHANGED', {
                    userId,
                    online: false,
                    lastSeen: now.toISOString(),
                    clientIds: [],
                });
            }
            callback(null, {});
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    getPresence: async (call, callback) => {
        const { userId } = call.request;
        if (!userId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('User ID is required')));
        }
        try {
            const deviceSetKey = `user:devices:${userId}`;
            const lastSeenKey = `user:lastseen:${userId}`;
            const devices = await redis_1.redisClient.sMembers(deviceSetKey);
            const activeDevices = [];
            for (const device of devices) {
                const active = await redis_1.redisClient.get(`user:presence:${userId}:${device}`);
                if (active) {
                    activeDevices.push(device);
                }
                else {
                    // Cleanup
                    await redis_1.redisClient.sRem(deviceSetKey, device);
                }
            }
            const isOnline = activeDevices.length > 0;
            const lastSeenStr = await redis_1.redisClient.get(lastSeenKey);
            const lastSeen = lastSeenStr ? new Date(lastSeenStr) : new Date();
            callback(null, {
                userId,
                online: isOnline,
                lastSeen: toProtoTimestamp(lastSeen),
                clientIds: activeDevices,
            });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    getBulkPresence: async (call, callback) => {
        const { userIds } = call.request;
        if (!userIds || !Array.isArray(userIds)) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('User IDs array is required')));
        }
        try {
            const presences = [];
            for (const userId of userIds) {
                const deviceSetKey = `user:devices:${userId}`;
                const lastSeenKey = `user:lastseen:${userId}`;
                const devices = await redis_1.redisClient.sMembers(deviceSetKey);
                const activeDevices = [];
                for (const device of devices) {
                    const active = await redis_1.redisClient.get(`user:presence:${userId}:${device}`);
                    if (active) {
                        activeDevices.push(device);
                    }
                    else {
                        await redis_1.redisClient.sRem(deviceSetKey, device);
                    }
                }
                const isOnline = activeDevices.length > 0;
                const lastSeenStr = await redis_1.redisClient.get(lastSeenKey);
                const lastSeen = lastSeenStr ? new Date(lastSeenStr) : new Date();
                presences.push({
                    userId,
                    online: isOnline,
                    lastSeen: toProtoTimestamp(lastSeen),
                    clientIds: activeDevices,
                });
            }
            callback(null, { presences });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
};
