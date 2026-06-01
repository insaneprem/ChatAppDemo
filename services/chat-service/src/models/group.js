"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupModel = void 0;
const mongoose_1 = require("mongoose");
const groupSchema = new mongoose_1.Schema({
    _id: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },
    avatarUrl: { type: String },
    creatorId: { type: String, required: true },
    adminIds: { type: [String], required: true, index: true },
    memberIds: { type: [String], required: true, index: true },
}, {
    timestamps: true,
    _id: false,
});
// Virtual for ID mapping to gRPC
groupSchema.virtual('id').get(function () {
    return this._id;
});
groupSchema.set('toJSON', { virtuals: true });
groupSchema.set('toObject', { virtuals: true });
exports.GroupModel = (0, mongoose_1.model)('Group', groupSchema);
