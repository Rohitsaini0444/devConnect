const socket = require('socket.io');
const logger = require('../config/logger');
const { storeMessage } = require('../services/chatService');

const initializeSocket = (server) => {
    try {
        const io = socket(server, {
            cors: {
                origin: process.env.WHITE_LISTED_URLS?.split(','),
                credentials: true
            }
        });
        logger.info("Socket.IO initialized");

        io.on('connection', (socket) => {
            logger.info(`Client connected: ${socket.id}`);

            socket.on('disconnect', (reason) => {
                logger.info(`Client ${socket.id} disconnected: ${reason}`);
            });

            socket.on('joinChat', ({ userId, targetUserId }) => {
                const roomName = [userId, targetUserId].sort().join('_');
                socket.join(roomName);
                logger.info(`User ${userId} joined chat room: ${roomName}`);
            });

            socket.on('leaveChat', ({ userId, targetUserId }) => {
                const roomName = [userId, targetUserId].sort().join('_');
                socket.leave(roomName);
                logger.info(`User ${userId} left chat room: ${roomName}`);
            });

            socket.on('error', (error) => {
                logger.error(`Socket.IO error: ${error}`);
            });

            socket.on('sendMessage', async ({ userId, targetUserId, text }) => {
                const roomId = [userId, targetUserId].sort().join('_');
                const sentAt = new Date().toISOString();
                io.to(roomId).emit('receiveMessage', {
                    senderId: userId,
                    text,
                    id: `${socket.id}-${sentAt}`,
                    createdAt: sentAt,
                    updatedAt: sentAt
                });
                try {
                    await storeMessage(userId, targetUserId, text);
                } catch (error) {
                    logger.error(`Failed to store message in DB: ${error}`);
                    return;
                }
            });
        });

        return io;
    }
    catch (error) {
        logger.error(`Error initializing Socket.IO: ${error}`);
        throw error;
    }
};

module.exports = initializeSocket;