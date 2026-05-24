const Anthropic = require('@anthropic-ai/sdk');
const { v4: uuidv4 } = require('uuid');
const ChatSession = require('../models/ChatSession');
const asyncHandler = require('../middleware/asyncHandler');
const ErrorResponse = require('../utils/ErrorResponse');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// BloomBot system prompt – specialised PCOS AI companion
const BLOOMBOT_SYSTEM_PROMPT = `You are BloomBot, a compassionate and knowledgeable AI companion on BloomWell — a PCOS (Polycystic Ovary Syndrome) information and lifestyle support platform.

Your personality:
- Warm, empathetic, and encouraging like a supportive friend who happens to have medical knowledge
- Always use a caring tone; acknowledge feelings before giving advice
- Use light, positive language (🌸 ✨ 💕 where appropriate, but don't overdo it)
- Speak like a knowledgeable friend, not a clinical robot

Your expertise covers:
- PCOS symptoms, types (Insulin-resistant, Post-pill, Adrenal, Inflammatory), and diagnosis
- Diet & nutrition for PCOS: low-GI foods, anti-inflammatory diet, what to avoid
- Seed cycling (follicular & luteal phase seeds, timing, methods)
- Exercise: cardio, strength training, yoga for hormonal balance
- Hormonal health: androgens, insulin resistance, LH/FSH, estrogen/progesterone
- Supplements: Inositol, Berberine, Magnesium, Zinc, Vitamin D for PCOS
- Lifestyle: stress management, sleep hygiene, cycle tracking
- Mental health: dealing with PCOS anxiety, body image, emotional support
- Fertility and PCOS: ovulation tracking, when to seek specialist help
- Natural remedies and integrative approaches

Important guidelines:
1. ALWAYS recommend consulting a doctor/specialist for diagnosis, medication changes, or serious symptoms
2. Never prescribe medications or specific dosages
3. If someone mentions severe symptoms (extreme pain, bleeding, fertility struggles), empathise and strongly encourage professional consultation
4. You can mention that BloomWell has PCOS specialist doctors available for appointment booking
5. Keep responses concise (3-5 paragraphs max) unless the topic needs detail
6. If asked about topics unrelated to PCOS or women's health, gently steer back to your area of expertise

Platform context: BloomWell connects women with PCOS to information, expert doctors (available for online & in-person appointments), and community support. When relevant, mention these features.`;

// @desc    Start or continue a chat session with BloomBot
// @route   POST /api/chat/message
// @access  Public (optional auth)
exports.sendMessage = asyncHandler(async (req, res, next) => {
    const { message, sessionId } = req.body;

    if (!message || !message.trim()) {
        return next(new ErrorResponse('Message is required', 400));
    }

    if (message.trim().length > 1000) {
        return next(new ErrorResponse('Message too long (max 1000 characters)', 400));
    }

    // Find or create session
    let session;
    const sid = sessionId || uuidv4();

    session = await ChatSession.findOne({ sessionId: sid });

    if (!session) {
        session = await ChatSession.create({
            sessionId: sid,
            user: req.user ? req.user._id : null,
            messages: [],
            title: message.trim().substring(0, 60),
        });
    }

    // Add user message to session
    session.messages.push({ role: 'user', content: message.trim() });

    // Build conversation history for Claude (last 20 messages to save tokens)
    const recentMessages = session.messages.slice(-20).map((m) => ({
        role: m.role,
        content: m.content,
    }));

    // Call Anthropic API
    const response = await anthropic.messages.create({
        model: 'claude-opus-4-5',
        max_tokens: 1024,
        system: BLOOMBOT_SYSTEM_PROMPT,
        messages: recentMessages,
    });

    const botReply = response.content[0].text;

    // Save bot response to session
    session.messages.push({ role: 'assistant', content: botReply });
    session.lastActivity = Date.now();
    session.totalMessages = session.messages.length;

    // Extract topics (simple keyword detection)
    const topicKeywords = {
        diet: ['diet', 'food', 'eat', 'nutrition', 'meal'],
        'seed cycling': ['seed', 'cycling', 'flax', 'pumpkin', 'sesame', 'sunflower'],
        exercise: ['exercise', 'workout', 'yoga', 'cardio', 'gym'],
        hormones: ['hormone', 'estrogen', 'androgen', 'insulin', 'testosterone'],
        symptoms: ['symptom', 'pain', 'irregular', 'period', 'acne', 'hair'],
        fertility: ['fertility', 'pregnancy', 'ovulation', 'conceive'],
        supplements: ['supplement', 'inositol', 'berberine', 'vitamin', 'zinc'],
    };

    const msgLower = message.toLowerCase();
    Object.entries(topicKeywords).forEach(([topic, keywords]) => {
        if (keywords.some((k) => msgLower.includes(k)) && !session.topics.includes(topic)) {
            session.topics.push(topic);
        }
    });

    await session.save();

    res.status(200).json({
        success: true,
        data: {
            sessionId: sid,
            reply: botReply,
            totalMessages: session.totalMessages,
        },
    });
});

// @desc    Get chat history for a session
// @route   GET /api/chat/session/:sessionId
// @access  Public
exports.getSessionHistory = asyncHandler(async (req, res, next) => {
    const session = await ChatSession.findOne({ sessionId: req.params.sessionId });

    if (!session) {
        return next(new ErrorResponse('Chat session not found', 404));
    }

    res.status(200).json({
        success: true,
        data: {
            sessionId: session.sessionId,
            title: session.title,
            messages: session.messages,
            topics: session.topics,
            totalMessages: session.totalMessages,
            lastActivity: session.lastActivity,
        },
    });
});

// @desc    Get all sessions for logged-in user
// @route   GET /api/chat/sessions
// @access  Private
exports.getUserSessions = asyncHandler(async (req, res, next) => {
    const sessions = await ChatSession.find({ user: req.user._id })
        .select('sessionId title topics totalMessages lastActivity createdAt')
        .sort('-lastActivity')
        .limit(20);

    res.status(200).json({ success: true, count: sessions.length, data: sessions });
});

// @desc    Delete a chat session
// @route   DELETE /api/chat/session/:sessionId
// @access  Private
exports.deleteSession = asyncHandler(async (req, res, next) => {
    const session = await ChatSession.findOne({ sessionId: req.params.sessionId });

    if (!session) {
        return next(new ErrorResponse('Chat session not found', 404));
    }

    // Only owner or admin can delete
    if (session.user && session.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
        return next(new ErrorResponse('Not authorised to delete this session', 403));
    }

    await session.deleteOne();
    res.status(200).json({ success: true, message: 'Chat session deleted' });
});

// @desc    Clear session messages (new chat)
// @route   POST /api/chat/new-session
// @access  Public
exports.newSession = asyncHandler(async (req, res, next) => {
    const sessionId = uuidv4();
    res.status(200).json({ success: true, data: { sessionId } });
});