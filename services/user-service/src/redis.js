"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.redisClient = void 0;
exports.initRedis = initRedis;
const redis_1 = require("redis");
const config_1 = require("./config");
exports.redisClient = (0, redis_1.createClient)({
    url: config_1.config.redisUrl,
});
exports.redisClient.on('error', (err) => {
    console.error('Redis Client Error:', err);
});
exports.redisClient.on('connect', () => {
    console.log('Redis Cache connected successfully.');
});
async function initRedis() {
    try {
        await exports.redisClient.connect();
    }
    catch (error) {
        console.error('Failed to connect to Redis cache:', error);
    }
}
