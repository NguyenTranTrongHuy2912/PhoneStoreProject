const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const { handleChat } = require('../controllers/chatController');

const message = (text) => ({ success: false, message: text });

// Tối đa 8 tin / phút / IP
const perMinute = rateLimit({
    windowMs: 60 * 1000,
    limit: 8,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: message('Bạn gửi tin quá nhanh, vui lòng thử lại sau ít phút.'),
});

// Tối đa 100 tin / ngày / IP (bảo vệ quota Gemini)
const perDay = rateLimit({
    windowMs: 24 * 60 * 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: message('Bạn đã dùng hết lượt hỏi trợ lý AI hôm nay.'),
});

router.post('/', perMinute, perDay, handleChat);

module.exports = router;