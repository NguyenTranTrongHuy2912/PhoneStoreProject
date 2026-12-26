const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const {
    registerUser,
    loginUser,
    getUserProfile,
    updateUserProfile,
    getAllUsers,
    updateUserRole,
    deleteUser,
    forgotPassword,
    resetPassword
} = require('../controllers/userController');

// Import middleware
const { protect } = require('../middleware/auth');
const { adminCheck } = require('../middleware/adminCheck');
const { validateRegister, validateLogin, validateProfile } = require('../middleware/validation');

// ── Giới hạn tần suất ──
const tooMany = (text) => ({ success: false, message: text });
const common = { standardHeaders: 'draft-7', legacyHeaders: false };
const byEmail = (prefix) => (req) =>
    `${prefix}:${String(req.body?.email || '').toLowerCase().slice(0, 200)}`;

// Tạo tài khoản: 10 lần / giờ / IP
const registerLimiter = rateLimit({
    ...common, windowMs: 60 * 60 * 1000, limit: 10,
    message: tooMany('Bạn đã tạo quá nhiều tài khoản, vui lòng thử lại sau.'),
});

// Quên mật khẩu: 3 lần / 15 phút / email và 20 lần / giờ / IP (chống spam email)
const forgotEmailLimiter = rateLimit({
    ...common, windowMs: 15 * 60 * 1000, limit: 3, keyGenerator: byEmail('forgot'),
    message: tooMany('Bạn yêu cầu mã quá nhiều lần, vui lòng thử lại sau 15 phút.'),
});
const forgotIpLimiter = rateLimit({
    ...common, windowMs: 60 * 60 * 1000, limit: 20,
    message: tooMany('Quá nhiều yêu cầu, vui lòng thử lại sau.'),
});

// Nhập OTP: 5 lần / 15 phút / email (chống dò mã 6 số)
const resetLimiter = rateLimit({
    ...common, windowMs: 15 * 60 * 1000, limit: 5, keyGenerator: byEmail('reset'),
    message: tooMany('Bạn nhập mã sai quá nhiều lần, vui lòng thử lại sau 15 phút.'),
});

// Route Đăng ký: POST /api/users/register
router.post('/register', registerLimiter, validateRegister, registerUser);

// Route Đăng nhập: POST /api/users/login (đã có giới hạn trong server.js)
router.post('/login', validateLogin, loginUser);

// Route Quên mật khẩu: POST /api/users/forgot-password
router.post('/forgot-password', forgotIpLimiter, forgotEmailLimiter, forgotPassword);

// Route Đặt lại mật khẩu: POST /api/users/reset-password
router.post('/reset-password', resetLimiter, resetPassword);

// Route Profile: GET /api/users/profile/:id (chính chủ hoặc admin)
router.get('/profile/:id', protect, getUserProfile);

// Route Get All Users: GET /api/users (Admin)
router.get('/', protect, adminCheck, getAllUsers);

// Route Update Profile: PUT /api/users/:id (chính chủ hoặc admin)
router.put('/:id', protect, validateProfile, updateUserProfile);

// Route Update User Role: PUT /api/users/:id/role (Admin)
router.put('/:id/role', protect, adminCheck, updateUserRole);

// Route Delete User: DELETE /api/users/:id (Admin)
router.delete('/:id', protect, adminCheck, deleteUser);

module.exports = router;