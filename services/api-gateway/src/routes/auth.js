"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = void 0;
const express_1 = require("express");
const grpc_clients_1 = require("../grpc-clients");
const utils_1 = require("../utils");
const router = (0, express_1.Router)();
// Register a new user
router.post('/register', async (req, res) => {
    const { phone, password, displayName } = req.body;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.authClient.register.bind(grpc_clients_1.authClient), { phone, password, displayName });
        res.status(201).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Login a user
router.post('/login', async (req, res) => {
    const { phone, password } = req.body;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.authClient.login.bind(grpc_clients_1.authClient), { phone, password });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Google OAuth exchange / login
router.post('/google', async (req, res) => {
    const { code } = req.body;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.authClient.googleAuth.bind(grpc_clients_1.authClient), { code });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
// Refresh authentication token
router.post('/refresh', async (req, res) => {
    const { refreshToken } = req.body;
    try {
        const response = await (0, utils_1.promisifyGrpc)(grpc_clients_1.authClient.refreshToken.bind(grpc_clients_1.authClient), { refreshToken });
        res.status(200).json(response);
    }
    catch (error) {
        (0, utils_1.handleHttpError)(res, error);
    }
});
exports.authRoutes = router;
