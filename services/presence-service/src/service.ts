import { ServerUnaryCall, sendUnaryData } from '@grpc/grpc-js';
import { GrpcError, BadRequestError } from '@chatly/shared';
import { redisClient } from './redis';
import { config } from './config';
import { publishPresenceEvent } from './kafka';

interface SetOnlineRequest {
  userId: string;
  clientId: string;
}

interface SetOfflineRequest {
  userId: string;
  clientId: string;
}

interface GetPresenceRequest {
  userId: string;
}

interface GetBulkPresenceRequest {
  userIds: string[];
}

function toProtoTimestamp(date: Date) {
  const time = date.getTime();
  return {
    seconds: Math.floor(time / 1000),
    nanos: (time % 1000) * 1e6,
  };
}

export const presenceServiceHandlers = {
  setOnline: async (call: ServerUnaryCall<SetOnlineRequest, any>, callback: sendUnaryData<any>) => {
    const { userId, clientId = 'default' } = call.request;

    if (!userId) {
      return callback(GrpcError.fromError(new BadRequestError('User ID is required')));
    }

    try {
      const deviceSetKey = `user:devices:${userId}`;
      const devicePresenceKey = `user:presence:${userId}:${clientId}`;
      const lastSeenKey = `user:lastseen:${userId}`;

      // Check if user was previously offline (no active devices in the set)
      const activeDevices = await redisClient.sMembers(deviceSetKey);
      const isFirstDevice = activeDevices.length === 0;

      // Add device to active set and set TTL on device presence
      await redisClient.sAdd(deviceSetKey, clientId);
      await redisClient.setEx(devicePresenceKey, config.heartbeatTtlSeconds, 'online');
      
      const now = new Date();
      await redisClient.set(lastSeenKey, now.toISOString());

      // If user just transitioned to online, publish event
      if (isFirstDevice) {
        await publishPresenceEvent('PRESENCE_CHANGED', {
          userId,
          online: true,
          timestamp: now.toISOString(),
          clientIds: [clientId],
        });
      }

      callback(null, {});
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  setOffline: async (call: ServerUnaryCall<SetOfflineRequest, any>, callback: sendUnaryData<any>) => {
    const { userId, clientId = 'default' } = call.request;

    if (!userId) {
      return callback(GrpcError.fromError(new BadRequestError('User ID is required')));
    }

    try {
      const deviceSetKey = `user:devices:${userId}`;
      const devicePresenceKey = `user:presence:${userId}:${clientId}`;
      const lastSeenKey = `user:lastseen:${userId}`;

      // Remove device from active set and delete device presence key
      await redisClient.sRem(deviceSetKey, clientId);
      await redisClient.del(devicePresenceKey);

      // Check remaining active devices
      const remainingDevices = await redisClient.sMembers(deviceSetKey);
      
      // Double check their keys in case some expired naturally but are still in the SSET
      const activeDevices: string[] = [];
      for (const device of remainingDevices) {
        const active = await redisClient.get(`user:presence:${userId}:${device}`);
        if (active) {
          activeDevices.push(device);
        } else {
          // Clean up expired device from the set
          await redisClient.sRem(deviceSetKey, device);
        }
      }

      const now = new Date();
      await redisClient.set(lastSeenKey, now.toISOString());

      // If no active devices remain, the user is offline
      if (activeDevices.length === 0) {
        await publishPresenceEvent('PRESENCE_CHANGED', {
          userId,
          online: false,
          lastSeen: now.toISOString(),
          clientIds: [],
        });
      }

      callback(null, {});
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  getPresence: async (call: ServerUnaryCall<GetPresenceRequest, any>, callback: sendUnaryData<any>) => {
    const { userId } = call.request;

    if (!userId) {
      return callback(GrpcError.fromError(new BadRequestError('User ID is required')));
    }

    try {
      const deviceSetKey = `user:devices:${userId}`;
      const lastSeenKey = `user:lastseen:${userId}`;

      const devices = await redisClient.sMembers(deviceSetKey);
      const activeDevices: string[] = [];

      for (const device of devices) {
        const active = await redisClient.get(`user:presence:${userId}:${device}`);
        if (active) {
          activeDevices.push(device);
        } else {
          // Cleanup
          await redisClient.sRem(deviceSetKey, device);
        }
      }

      const isOnline = activeDevices.length > 0;
      const lastSeenStr = await redisClient.get(lastSeenKey);
      const lastSeen = lastSeenStr ? new Date(lastSeenStr) : new Date();

      callback(null, {
        userId,
        online: isOnline,
        lastSeen: toProtoTimestamp(lastSeen),
        clientIds: activeDevices,
      });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  getBulkPresence: async (call: ServerUnaryCall<GetBulkPresenceRequest, any>, callback: sendUnaryData<any>) => {
    const { userIds } = call.request;

    if (!userIds || !Array.isArray(userIds)) {
      return callback(GrpcError.fromError(new BadRequestError('User IDs array is required')));
    }

    try {
      const presences = [];

      for (const userId of userIds) {
        const deviceSetKey = `user:devices:${userId}`;
        const lastSeenKey = `user:lastseen:${userId}`;

        const devices = await redisClient.sMembers(deviceSetKey);
        const activeDevices: string[] = [];

        for (const device of devices) {
          const active = await redisClient.get(`user:presence:${userId}:${device}`);
          if (active) {
            activeDevices.push(device);
          } else {
            await redisClient.sRem(deviceSetKey, device);
          }
        }

        const isOnline = activeDevices.length > 0;
        const lastSeenStr = await redisClient.get(lastSeenKey);
        const lastSeen = lastSeenStr ? new Date(lastSeenStr) : new Date();

        presences.push({
          userId,
          online: isOnline,
          lastSeen: toProtoTimestamp(lastSeen),
          clientIds: activeDevices,
        });
      }

      callback(null, { presences });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },
};
