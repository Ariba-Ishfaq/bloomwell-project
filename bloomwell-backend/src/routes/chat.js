const express = require('express');
const router = express.Router();
const { sendMessage, getSessionHistory, getUserSessions, deleteSession, newSession } = require('../controllers/chatController');
const { protect, optionalAuth } = require('../middleware/auth');

router.post('/message', optionalAuth, sendMessage);
router.get('/session/:sessionId', getSessionHistory);
router.post('/new-session', newSession);
router.get('/sessions', protect, getUserSessions);
router.delete('/session/:sessionId', protect, deleteSession);

module.exports = router;