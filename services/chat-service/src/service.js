"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chatServiceHandlers = void 0;
const shared_1 = require("@chatly/shared");
const uuid_1 = require("uuid");
const group_1 = require("./models/group");
const kafka_1 = require("./kafka");
function toProtoTimestamp(date) {
    const time = date.getTime();
    return {
        seconds: Math.floor(time / 1000),
        nanos: (time % 1000) * 1e6,
    };
}
function mapGroupToProto(group) {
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
exports.chatServiceHandlers = {
    createGroup: async (call, callback) => {
        const { name, creatorId, memberIds = [], avatarUrl, description } = call.request;
        if (!name || !creatorId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Group name and creator ID are required')));
        }
        try {
            const groupId = (0, uuid_1.v4)();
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
            const group = await group_1.GroupModel.create(groupData);
            const protoGroup = mapGroupToProto(group);
            // Emit event
            await (0, kafka_1.publishChatEvent)('GROUP_CREATED', protoGroup);
            callback(null, { group: protoGroup });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    updateGroup: async (call, callback) => {
        const { groupId, userId, name, avatarUrl, description } = call.request;
        if (!groupId || !userId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Group ID and User ID are required')));
        }
        try {
            const group = await group_1.GroupModel.findById(groupId);
            if (!group) {
                throw new shared_1.NotFoundError('Group not found');
            }
            // Check if user is an admin
            if (!group.adminIds.includes(userId)) {
                throw new shared_1.ForbiddenError('Only admins can update group details');
            }
            if (name !== undefined)
                group.name = name;
            if (avatarUrl !== undefined)
                group.avatarUrl = avatarUrl;
            if (description !== undefined)
                group.description = description;
            group.updatedAt = new Date();
            await group.save();
            const protoGroup = mapGroupToProto(group);
            await (0, kafka_1.publishChatEvent)('GROUP_UPDATED', protoGroup);
            callback(null, { group: protoGroup });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    addMember: async (call, callback) => {
        const { groupId, adminId, memberId } = call.request;
        if (!groupId || !adminId || !memberId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Group ID, Admin ID, and Member ID are required')));
        }
        try {
            const group = await group_1.GroupModel.findById(groupId);
            if (!group) {
                throw new shared_1.NotFoundError('Group not found');
            }
            if (!group.adminIds.includes(adminId)) {
                throw new shared_1.ForbiddenError('Only admins can add members to this group');
            }
            if (!group.memberIds.includes(memberId)) {
                group.memberIds.push(memberId);
                group.updatedAt = new Date();
                await group.save();
            }
            const protoGroup = mapGroupToProto(group);
            await (0, kafka_1.publishChatEvent)('GROUP_MEMBER_ADDED', {
                groupId,
                addedMemberId: memberId,
                adminId,
                group: protoGroup,
            });
            callback(null, { group: protoGroup });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    removeMember: async (call, callback) => {
        const { groupId, adminId, memberId } = call.request;
        if (!groupId || !adminId || !memberId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Group ID, Admin ID, and Member ID are required')));
        }
        try {
            const group = await group_1.GroupModel.findById(groupId);
            if (!group) {
                throw new shared_1.NotFoundError('Group not found');
            }
            if (!group.adminIds.includes(adminId)) {
                throw new shared_1.ForbiddenError('Only admins can remove members from this group');
            }
            if (memberId === group.creatorId) {
                throw new shared_1.BadRequestError('Group creator cannot be removed');
            }
            // Remove from members and admins
            group.memberIds = group.memberIds.filter(id => id !== memberId);
            group.adminIds = group.adminIds.filter(id => id !== memberId);
            group.updatedAt = new Date();
            await group.save();
            const protoGroup = mapGroupToProto(group);
            await (0, kafka_1.publishChatEvent)('GROUP_MEMBER_REMOVED', {
                groupId,
                removedMemberId: memberId,
                adminId,
                group: protoGroup,
            });
            callback(null, { group: protoGroup });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    leaveGroup: async (call, callback) => {
        const { groupId, memberId } = call.request;
        if (!groupId || !memberId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Group ID and Member ID are required')));
        }
        try {
            const group = await group_1.GroupModel.findById(groupId);
            if (!group) {
                throw new shared_1.NotFoundError('Group not found');
            }
            if (!group.memberIds.includes(memberId)) {
                throw new shared_1.BadRequestError('User is not a member of this group');
            }
            // Remove from members and admins
            group.memberIds = group.memberIds.filter(id => id !== memberId);
            const wasAdmin = group.adminIds.includes(memberId);
            group.adminIds = group.adminIds.filter(id => id !== memberId);
            // Handle last member leaving
            if (group.memberIds.length === 0) {
                await group_1.GroupModel.findByIdAndDelete(groupId);
                await (0, kafka_1.publishChatEvent)('GROUP_DELETED', { groupId });
                return callback(null, {});
            }
            // If user was an admin and no admins remain, assign the first member as admin
            if (wasAdmin && group.adminIds.length === 0 && group.memberIds.length > 0) {
                const newAdminId = group.memberIds[0];
                group.adminIds.push(newAdminId);
            }
            group.updatedAt = new Date();
            await group.save();
            const protoGroup = mapGroupToProto(group);
            await (0, kafka_1.publishChatEvent)('GROUP_MEMBER_LEFT', {
                groupId,
                leftMemberId: memberId,
                group: protoGroup,
            });
            callback(null, {});
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
    getGroup: async (call, callback) => {
        const { groupId, userId } = call.request;
        if (!groupId || !userId) {
            return callback(shared_1.GrpcError.fromError(new shared_1.BadRequestError('Group ID and User ID are required')));
        }
        try {
            const group = await group_1.GroupModel.findById(groupId);
            if (!group) {
                throw new shared_1.NotFoundError('Group not found');
            }
            // Only members are allowed to view group details
            if (!group.memberIds.includes(userId)) {
                throw new shared_1.ForbiddenError('Access denied: User is not a member of this group');
            }
            callback(null, { group: mapGroupToProto(group) });
        }
        catch (error) {
            callback(shared_1.GrpcError.fromError(error));
        }
    },
};
