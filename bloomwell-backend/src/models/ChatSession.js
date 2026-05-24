const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
});

const ChatSessionSchema = new mongoose.Schema(
    {
        sessionId: { type: String, required: true, unique: true },
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        messages: [MessageSchema],
        title: String,
        isActive: { type: Boolean, default: true },
        lastActivity: { type: Date, default: Date.now },
        totalMessages: { type: Number, default: 0 },
        topics: [String],
    },
    { timestamps: true }
);

module.exports = mongoose.model('ChatSession', ChatSessionSchema);