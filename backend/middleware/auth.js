const jwt = require('jsonwebtoken');

// Bắt buộc phải có JWT_SECRET, không dùng khóa mặc định
// (khóa mặc định công khai cho phép bất kỳ ai tự tạo token admin).
const getSecret = () => {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET chưa được cấu hình');
    }
    return process.env.JWT_SECRET;
};

/**
 * MIDDLEWARE: Xác thực JWT Token
 * Header: "Authorization: Bearer <token>"
 * Hợp lệ -> req.user = { _id, role }; không hợp lệ -> 401
 */
exports.protect = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Không tìm thấy token, vui lòng đăng nhập'
            });
        }

        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, getSecret(), { algorithms: ['HS256'] });

        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Token không hợp lệ hoặc đã hết hạn'
        });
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