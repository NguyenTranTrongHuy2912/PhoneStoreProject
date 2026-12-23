const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');

// Bắt buộc phải có JWT_SECRET, không dùng khóa mặc định
const getSecret = () => {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET chưa được cấu hình');
    }
    return process.env.JWT_SECRET;
};

/**
 * MIDDLEWARE: Xác thực JWT Token
 * Header: "Authorization: Bearer <token>"
 *
 * Sau khi token hợp lệ, đọc lại role từ database để:
 *  - người bị xóa không còn dùng được token cũ
 *  - người bị hạ quyền admin mất quyền ngay, không phải chờ token hết hạn
 * req.user giữ nguyên dạng cũ: { _id: <string>, role }
 */
exports.protect = async (req, res, next) => {
    let decoded;
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Không tìm thấy token, vui lòng đăng nhập'
            });
        }

        const token = authHeader.split(' ')[1];
        decoded = jwt.verify(token, getSecret(), { algorithms: ['HS256'] });

        if (!mongoose.isValidObjectId(decoded._id)) {
            throw new Error('invalid payload');
        }
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Token không hợp lệ hoặc đã hết hạn'
        });
    }

    try {
        const user = await User.findById(decoded._id).select('role');
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Tài khoản không còn tồn tại'
            });
        }

        req.user = { _id: String(user._id), role: user.role };
        next();
    } catch (error) {
        console.error('[Auth] lỗi khi kiểm tra người dùng:', error);
        return res.status(500).json({ success: false, message: 'Lỗi máy chủ' });
    }
};

/**
 * Tạo JWT Token (dùng khi login/register thành công)
 *   const token = generateToken(user._id, user.role);
 */
exports.generateToken = (userId, role = 'customer') => {
    return jwt.sign(
        { _id: userId, role },
        getSecret(),
        { expiresIn: '7d', algorithm: 'HS256' }
    );
};