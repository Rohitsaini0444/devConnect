const mongoos = require('mongoose');
const messageSchema = new mongoos.Schema({
    senderId:{
        type: mongoos.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    text:{
        type:String,
        required: true
    }
}, {
    timestamps:true
})

const chatSchema = new mongoos.Schema({
    participants:[
        {type: mongoos.Schema.Types.ObjectId, ref:'User', required: true}
    ],
    messages:[messageSchema]
})

const Chat = new mongoos.model('Chat', chatSchema)
module.exports = Chat;

