import { ServerUnaryCall, sendUnaryData } from '@grpc/grpc-js';
import { GrpcError, BadRequestError, NotFoundError, ForbiddenError } from '@chatly/shared';
import { v4 as uuidv4 } from 'uuid';
import { GroupModel } from './models/group';
import { publishChatEvent } from './kafka';

interface CreateGroupRequest {
  name: string;
  creatorId: string;
  memberIds: string[];
  avatarUrl?: string;
  description?: string;
}

interface UpdateGroupRequest {
  groupId: string;
  userId: string;
  name?: string;
  avatarUrl?: string;
  description?: string;
}

interface MemberRequest {
  groupId: string;
  adminId: string;
  memberId: string;
}

interface LeaveGroupRequest {
  groupId: string;
  memberId: string;
}

interface GetGroupRequest {
  groupId: string;
  userId: string;
}

function toProtoTimestamp(date: Date) {
  const time = date.getTime();
  return {
    seconds: Math.floor(time / 1000),
    nanos: (time % 1000) * 1e6,
  };
}

function mapGroupToProto(group: any) {
  return {
    id: group.id || group._id,
    name: group.name,
    description: group.description || '',
    avatarUrl: group.avatarUrl || '',
    creatorId: group.creatorId,
    adminIds: group.adminIds,
    memberIds: group.memberIds,
    createdAt: toProtoTimestamp(group.createdAt),
    updatedAt: toProtoTimestamp(group.updatedAt),
  };
}

export const chatServiceHandlers = {
  createGroup: async (call: ServerUnaryCall<CreateGroupRequest, any>, callback: sendUnaryData<any>) => {
    const { name, creatorId, memberIds = [], avatarUrl, description } = call.request;

    if (!name || !creatorId) {
      return callback(GrpcError.fromError(new BadRequestError('Group name and creator ID are required')));
    }

    try {
      const groupId = uuidv4();
      
      // Ensure creator is part of members and admins
      const membersSet = new Set([creatorId, ...memberIds]);
      const finalMemberIds = Array.from(membersSet);
      const finalAdminIds = [creatorId];

      const groupData = {
        _id: groupId,
        name,
        description: description || undefined,
        avatarUrl: avatarUrl || undefined,
        creatorId,
        adminIds: finalAdminIds,
        memberIds: finalMemberIds,
      };

      const group = await GroupModel.create(groupData);
      const protoGroup = mapGroupToProto(group);

      // Emit event
      await publishChatEvent('GROUP_CREATED', protoGroup);

      callback(null, { group: protoGroup });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  updateGroup: async (call: ServerUnaryCall<UpdateGroupRequest, any>, callback: sendUnaryData<any>) => {
    const { groupId, userId, name, avatarUrl, description } = call.request;

    if (!groupId || !userId) {
      return callback(GrpcError.fromError(new BadRequestError('Group ID and User ID are required')));
    }

    try {
      const group = await GroupModel.findById(groupId);
      if (!group) {
        throw new NotFoundError('Group not found');
      }

      // Check if user is an admin
      if (!group.adminIds.includes(userId)) {
        throw new ForbiddenError('Only admins can update group details');
      }

      if (name !== undefined) group.name = name;
      if (avatarUrl !== undefined) group.avatarUrl = avatarUrl;
      if (description !== undefined) group.description = description;
      group.updatedAt = new Date();

      await group.save();
      const protoGroup = mapGroupToProto(group);

      await publishChatEvent('GROUP_UPDATED', protoGroup);

      callback(null, { group: protoGroup });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  addMember: async (call: ServerUnaryCall<MemberRequest, any>, callback: sendUnaryData<any>) => {
    const { groupId, adminId, memberId } = call.request;

    if (!groupId || !adminId || !memberId) {
      return callback(GrpcError.fromError(new BadRequestError('Group ID, Admin ID, and Member ID are required')));
    }

    try {
      const group = await GroupModel.findById(groupId);
      if (!group) {
        throw new NotFoundError('Group not found');
      }

      if (!group.adminIds.includes(adminId)) {
        throw new ForbiddenError('Only admins can add members to this group');
      }

      if (!group.memberIds.includes(memberId)) {
        group.memberIds.push(memberId);
        group.updatedAt = new Date();
        await group.save();
      }

      const protoGroup = mapGroupToProto(group);
      await publishChatEvent('GROUP_MEMBER_ADDED', {
        groupId,
        addedMemberId: memberId,
        adminId,
        group: protoGroup,
      });

      callback(null, { group: protoGroup });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  removeMember: async (call: ServerUnaryCall<MemberRequest, any>, callback: sendUnaryData<any>) => {
    const { groupId, adminId, memberId } = call.request;

    if (!groupId || !adminId || !memberId) {
      return callback(GrpcError.fromError(new BadRequestError('Group ID, Admin ID, and Member ID are required')));
    }

    try {
      const group = await GroupModel.findById(groupId);
      if (!group) {
        throw new NotFoundError('Group not found');
      }

      if (!group.adminIds.includes(adminId)) {
        throw new ForbiddenError('Only admins can remove members from this group');
      }

      if (memberId === group.creatorId) {
        throw new BadRequestError('Group creator cannot be removed');
      }

      // Remove from members and admins
      group.memberIds = group.memberIds.filter(id => id !== memberId);
      group.adminIds = group.adminIds.filter(id => id !== memberId);
      group.updatedAt = new Date();
      await group.save();

      const protoGroup = mapGroupToProto(group);
      await publishChatEvent('GROUP_MEMBER_REMOVED', {
        groupId,
        removedMemberId: memberId,
        adminId,
        group: protoGroup,
      });

      callback(null, { group: protoGroup });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  leaveGroup: async (call: ServerUnaryCall<LeaveGroupRequest, any>, callback: sendUnaryData<any>) => {
    const { groupId, memberId } = call.request;

    if (!groupId || !memberId) {
      return callback(GrpcError.fromError(new BadRequestError('Group ID and Member ID are required')));
    }

    try {
      const group = await GroupModel.findById(groupId);
      if (!group) {
        throw new NotFoundError('Group not found');
      }

      if (!group.memberIds.includes(memberId)) {
        throw new BadRequestError('User is not a member of this group');
      }

      // Remove from members and admins
      group.memberIds = group.memberIds.filter(id => id !== memberId);
      const wasAdmin = group.adminIds.includes(memberId);
      group.adminIds = group.adminIds.filter(id => id !== memberId);

      // Handle last member leaving
      if (group.memberIds.length === 0) {
        await GroupModel.findByIdAndDelete(groupId);
        await publishChatEvent('GROUP_DELETED', { groupId });
        return callback(null, {});
      }

      // If user was an admin and no admins remain, assign the first member as admin
      if (wasAdmin && group.adminIds.length === 0 && group.memberIds.length > 0) {
        const newAdminId = group.memberIds[0]!;
        group.adminIds.push(newAdminId);
      }

      group.updatedAt = new Date();
      await group.save();

      const protoGroup = mapGroupToProto(group);
      await publishChatEvent('GROUP_MEMBER_LEFT', {
        groupId,
        leftMemberId: memberId,
        group: protoGroup,
      });

      callback(null, {});
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },

  getGroup: async (call: ServerUnaryCall<GetGroupRequest, any>, callback: sendUnaryData<any>) => {
    const { groupId, userId } = call.request;

    if (!groupId || !userId) {
      return callback(GrpcError.fromError(new BadRequestError('Group ID and User ID are required')));
    }

    try {
      const group = await GroupModel.findById(groupId);
      if (!group) {
        throw new NotFoundError('Group not found');
      }

      // Only members are allowed to view group details
      if (!group.memberIds.includes(userId)) {
        throw new ForbiddenError('Access denied: User is not a member of this group');
      }

      callback(null, { group: mapGroupToProto(group) });
    } catch (error) {
      callback(GrpcError.fromError(error));
    }
  },
};
