const Chat = require('../models/chat');
const logger = require('../config/logger');

const getOrCreateChat = async (userId1, userId2) => {
    try {
        let chat = await Chat.findOne({
            participants: {
                $all: [userId1, userId2],
                $size: 2
            }
        });
        if (!chat) {
            chat = await Chat.create({
                participants: [userId1, userId2]
            });
        }
        return chat;
    }
    catch (error) {
        logger.error({ err: error, userId1, userId2 }, 'Failed to get or create chat');
        throw error;
    }
};

const storeMessage = async (userId1, userId2, message) => {
    try {
        const chat = await getOrCreateChat(userId1, userId2);
        if (!chat) {
            throw new Error('Chat not found');
        }

        const newMessage = {
            senderId: userId1,
            text: message
        };

        chat.messages.push(newMessage);
        await chat.save();

        return newMessage;
    } catch (error) {
        logger.error({ err: error, userId1, userId2, message }, 'Failed to store message');
        throw error;
    }
};


module.exports = { getOrCreateChat, storeMessage };