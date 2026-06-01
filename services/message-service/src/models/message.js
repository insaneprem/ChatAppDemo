"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessageModel = void 0;
const mongoose_1 = require("mongoose");
const shared_1 = require("@chatly/shared");
const messageSchema = new mongoose_1.Schema({
    _id: { type: String, required: true },
    senderId: { type: String, required: true, index: true },
    receiverId: { type: String, index: true },
    conversationId: { type: String, required: true, index: true },
    content: { type: String, required: true },
    type: {
        type: String,
        enum: Object.values(shared_1.MessageType),
        default: shared_1.MessageType.TEXT,
        required: true,
    },
    status: {
        type: String,
        enum: Object.values(shared_1.MessageStatus),
        default: shared_1.MessageStatus.SENT,
        required: true,
    },
    replyToId: { type: String },
    mediaUrl: { type: String },
    reactions: {
        type: [
            {
                userId: { type: String, required: true },
                emoji: { type: String, required: true },
                createdAt: { type: Date, default: Date.now },
            },
        ],
        default: [],
    },
}, {
    timestamps: true,
    _id: false,
});
messageSchema.index({ content: 'text' });
// Virtual for ID mapping to gRPC
messageSchema.virtual('id').get(function () {
    return this._id;
});
messageSchema.set('toJSON', { virtuals: true });
messageSchema.set('toObject', { virtuals: true });
exports.MessageModel = (0, mongoose_1.model)('Message', messageSchema);
