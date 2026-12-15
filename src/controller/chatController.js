const {getOrCreateChat} = require('../services/chatService.js');

const getChatHistory = async (req, res) => {
    try {
        const userId = req?.user?._id;
        const { recieverUserId } = req.body;
        const chatHistory = await getOrCreateChat(userId, recieverUserId);
        res.json(chatHistory);
    } catch (error) {   
        res.status(500).json({ error: 'Failed to fetch chat history' });
    }
}

module.exports = { getChatHistory };