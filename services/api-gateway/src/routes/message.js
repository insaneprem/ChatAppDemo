"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.messageRoutes = void 0;
const express_1 = require("express");
const grpc_clients_1 = require("../grpc-clients");
const utils_1 = require("../utils");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// Apply auth middleware to all messaging routes
router.use(auth_1.authMiddleware);
// Get conversation list for current user
router.get('/conversations', async (req, res) => {
    const userId = req.user?.userId;
    const { limit = 20, offset = 0 } = req.query;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.messageClient.getConversations.bind(grpc_clients_1.messageClient), {
            userId,
            limit: parseInt(limit, 10),
            offset: parseInt(offset, 10),
        });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Get message history in a conversation (supports search query q)
router.get('/:conversationId', async (req, res) => {
    const { conversationId } = req.params;
    const { limit = 50, offset = 0, q = '' } = req.query;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.messageClient.getMessages.bind(grpc_clients_1.messageClient), {
            conversationId,
            limit: parseInt(limit, 10),
            offset: parseInt(offset, 10),
            query: q,
        });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Send a REST-based message (e.g. for fallback or file upload paths)
router.post('/', async (req, res) => {
    const senderId = req.user?.userId;
    const { receiverId, content, type, replyToId, mediaUrl, conversationId } = req.body;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.messageClient.sendMessage.bind(grpc_clients_1.messageClient), {
            senderId,
            receiverId,
            content,
            type,
            replyToId,
            mediaUrl,
            conversationId,
        });
        res.status(201).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Edit a message
router.put('/:messageId', async (req, res) => {
    const senderId = req.user?.userId;
    const { messageId } = req.params;
    const { content } = req.body;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.messageClient.editMessage.bind(grpc_clients_1.messageClient), {
            messageId,
            senderId,
            newContent: content,
        });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Soft-delete a message
router.delete('/:messageId', async (req, res) => {
    const senderId = req.user?.userId;
    const { messageId } = req.params;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.messageClient.deleteMessage.bind(grpc_clients_1.messageClient), {
            messageId,
            senderId,
        });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Mark message as read
router.post('/:messageId/read', async (req, res) => {
    const userId = req.user?.userId;
    const { messageId } = req.params;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.messageClient.updateMessageStatus.bind(grpc_clients_1.messageClient), {
            messageId,
            status: 'READ',
            userId,
        });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// React to a message (ADD or REMOVE emoji reaction)
router.post('/:messageId/react', async (req, res) => {
    const userId = req.user?.userId;
    const { messageId } = req.params;
    const { emoji, action = 'ADD' } = req.body;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.messageClient.reactMessage.bind(grpc_clients_1.messageClient), {
            messageId,
            userId,
            emoji,
            action,
        });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
exports.messageRoutes = router;
