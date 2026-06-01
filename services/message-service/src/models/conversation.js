"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConversationModel = void 0;
const mongoose_1 = require("mongoose");
const conversationSchema = new mongoose_1.Schema({
    _id: { type: String, required: true },
    type: { type: String, enum: ['DIRECT', 'GROUP'], required: true },
    name: { type: String },
    avatarUrl: { type: String },
    lastMessage: {
        type: {
            id: { type: String, required: true },
            senderId: { type: String, required: true },
            content: { type: String, required: true },
            type: { type: String, required: true },
            status: { type: String, required: true },
            createdAt: { type: Date, required: true },
            mediaUrl: { type: String },
        },
        required: false,
    },
    unreadCounts: {
        type: Map,
        of: Number,
        default: new Map(),
    },
    memberIds: {
        type: [String],
        required: true,
        index: true,
    },
}, {
    timestamps: true,
    _id: false,
});
// Virtual for ID mapping to gRPC
conversationSchema.virtual('id').get(function () {
    return this._id;
});
conversationSchema.set('toJSON', { virtuals: true });
conversationSchema.set('toObject', { virtuals: true });
exports.ConversationModel = (0, mongoose_1.model)('Conversation', conversationSchema);
