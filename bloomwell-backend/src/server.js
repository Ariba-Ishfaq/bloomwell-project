require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

connectDB();

const app = express();

// ── 1. HELMET first ──
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// ── 2. CORS second ──
app.use(cors({
    origin: ['http://localhost:5500', 'http://127.0.0.1:5500', 'http://localhost:3000', '*'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── 3. BODY PARSERS third (THIS IS THE FIX) ──
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── 4. MORGAN after ──
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// ── 5. STATIC FILES ──
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ── 6. RATE LIMITERS ──
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    message: { success: false, error: 'Too many requests, please try again later.' },
});

const chatLimiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    max: 20,
    message: { success: false, error: 'Too many messages. Please wait a moment.' },
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { success: false, error: 'Too many auth attempts, try again in 15 minutes.' },
});

app.use(globalLimiter);

// ── 7. HEALTH CHECK ──
app.get('/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: '🌸 BloomWell API is running',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
    });
});

// ── 8. ROUTES ──
app.use('/api/auth', authLimiter, require('./routes/auth'));
app.use('/api/chat', chatLimiter, require('./routes/chat'));
app.use('/api/blogs', require('./routes/blogs'));
app.use('/api/doctors', require('./routes/doctors'));
app.use('/api/appointments', require('./routes/appointments'));

// ── 9. 404 HANDLER ──
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: `Route ${req.method} ${req.originalUrl} not found`,
    });
});

// ── 10. ERROR HANDLER ──
app.use(errorHandler);

// ── 11. START SERVER ──
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
    console.log(`🌸 BloomWell API running on http://localhost:${PORT}`);
});

process.on('unhandledRejection', (err) => {
    console.error(`💥 Unhandled Rejection: ${err.message}`);
    server.close(() => process.exit(1));
});

process.on('uncaughtException', (err) => {
    console.error(`💥 Uncaught Exception: ${err.message}`);
    process.exit(1);
});

module.exports = app;