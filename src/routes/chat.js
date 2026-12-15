const chatRouter = require('express').Router();
const { getChatHistory } = require('../controller/chatController');

// Route to get chat history for a user
chatRouter.post('/history', getChatHistory);   
module.exports = chatRouter;