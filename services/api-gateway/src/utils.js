"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.promisifyGrpc = promisifyGrpc;
exports.handleHttpError = handleHttpError;
/**
 * Promisifies a standard gRPC client unary call.
 */
function promisifyGrpc(clientMethod, request) {
    return new Promise((resolve, reject) => {
        clientMethod(request, (error, response) => {
            if (error) {
                reject(error);
            }
            else {
                resolve(response);
            }
        });
    });
}
/**
 * Maps gRPC errors to REST HTTP responses.
 */
function handleHttpError(res, error) {
    console.error('gRPC Error received at gateway:', error);
    const code = error.code;
    const message = error.details || error.message || 'Internal server error';
    switch (code) {
        case 3: // INVALID_ARGUMENT
            return res.status(400).json({ error: message });
        case 16: // UNAUTHENTICATED
            return res.status(401).json({ error: message });
        case 7: // PERMISSION_DENIED
            return res.status(403).json({ error: message });
        case 5: // NOT_FOUND
            return res.status(404).json({ error: message });
        case 6: // ALREADY_EXISTS
            return res.status(409).json({ error: message });
        case 8: // RESOURCE_EXHAUSTED
            return res.status(429).json({ error: message });
        case 13: // INTERNAL
        default:
            return res.status(500).json({ error: message });
    }
}
