/**
 * MIDDLEWARE: Xử lý lỗi thống nhất (đặt cuối server.js, sau tất cả routes)
 */

class AppError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.statusCode = statusCode;
    }
}

exports.errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode || err.status || 500;
    let message = err.message || 'Lỗi server';

    // 1. MongoDB Duplicate Key Error (Email đã tồn tại)
    if (err.code === 11000) {
        statusCode = 400;
        const field = Object.keys(err.keyPattern || {})[0] || 'Dữ liệu';
        message = `${field} đã tồn tại trong hệ thống`;
    }

    // 2. MongoDB Cast Error (ID không hợp lệ)
    if (err.name === 'CastError') {
        statusCode = 400;
        message = 'ID không hợp lệ';
    }

    // 3. Mongoose Validation Error
    if (err.name === 'ValidationError') {
        statusCode = 400;
        message = Object.values(err.errors).map((e) => e.message).join(', ');
    }

    // 4. JWT Token Error
    if (err.name === 'JsonWebTokenError') {
        statusCode = 401;
        message = 'Token không hợp lệ';
    }

    // 5. JWT Expired Error
    if (err.name === 'TokenExpiredError') {
        statusCode = 401;
        message = 'Token đã hết hạn, vui lòng đăng nhập lại';
    }

    // Lỗi 5xx: ghi log, và chỉ hiện chi tiết khi đang development
    if (statusCode >= 500) {
        console.error('[Error]', err);
        if (process.env.NODE_ENV !== 'development') {
            message = 'Lỗi server';
        }
    }

    return res.status(statusCode).json({
        success: false,
        message,
        statusCode,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
};

/**
 * 404 Not Found Handler
 */
exports.notFoundHandler = (req, res, next) => {
    const message = `Route ${req.originalUrl} không tồn tại`;
    next(new AppError(message, 404));
};

module.exports = {
    AppError,
    errorHandler: exports.errorHandler,
    notFoundHandler: exports.notFoundHandler
};