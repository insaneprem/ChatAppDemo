"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userRoutes = void 0;
const express_1 = require("express");
const grpc_clients_1 = require("../grpc-clients");
const utils_1 = require("../utils");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// Apply auth middleware to all user routes
router.use(auth_1.authMiddleware);
// Get current user's profile
router.get('/profile', async (req, res) => {
    const userId = req.user?.userId;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.userClient.getProfile.bind(grpc_clients_1.userClient), { userId });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Get a specific user's profile
router.get('/profile/:userId', async (req, res) => {
    const { userId } = req.params;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.userClient.getProfile.bind(grpc_clients_1.userClient), { userId });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Update current user's profile
router.put('/profile', async (req, res) => {
    const userId = req.user?.userId;
    const { displayName, avatarUrl, bio } = req.body;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.userClient.updateProfile.bind(grpc_clients_1.userClient), { userId, displayName, avatarUrl, bio });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Search users by display name, phone, or email
router.get('/search', async (req, res) => {
    const { q } = req.query;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.userClient.searchUsers.bind(grpc_clients_1.userClient), { query: q });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Get contacts of current user
router.get('/contacts', async (req, res) => {
    const userId = req.user?.userId;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.userClient.getContacts.bind(grpc_clients_1.userClient), { userId });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Add a contact
router.post('/contacts', async (req, res) => {
    const userId = req.user?.userId;
    const { contactId } = req.body;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.userClient.addContact.bind(grpc_clients_1.userClient), { userId, contactId });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Block a contact
router.post('/contacts/block', async (req, res) => {
    const userId = req.user?.userId;
    const { contactId } = req.body;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.userClient.blockContact.bind(grpc_clients_1.userClient), { userId, contactId });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Unblock a contact
router.post('/contacts/unblock', async (req, res) => {
    const userId = req.user?.userId;
    const { contactId } = req.body;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.userClient.unblockContact.bind(grpc_clients_1.userClient), { userId, contactId });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
exports.userRoutes = router;
