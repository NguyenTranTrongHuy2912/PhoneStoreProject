const crypto = require('crypto');
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const { generateToken } = require('../middleware/auth');
const sendEmail = require('../utils/sendEmail');

// Không bao giờ trả các trường này về client
const HIDDEN_FIELDS = '-password -resetPasswordOtp -resetPasswordOtpExpires';

const MIN_PASSWORD_LENGTH = 8;  // khớp với validation.js
const MAX_PASSWORD_LENGTH = 72; // bcrypt chỉ dùng tối đa 72 byte đầu

const isString = (v) => typeof v === 'string';

const sendError = (res, error, context) => {
    if (error.code === 11000) {
        return res.status(400).json({ success: false, message: 'Email đã được sử dụng' });
    }
    if (error.name === 'ValidationError' || error.name === 'CastError') {
        return res.status(400).json({ success: false, message: 'Dữ liệu không hợp lệ' });
    }
    console.error(`[User] ${context}:`, error);
    return res.status(500).json({ success: false, message: 'Lỗi máy chủ' });
};

// OTP được lưu dạng băm (HMAC) chứ không lưu thẳng
const hashOtp = (otp) =>
    crypto.createHmac('sha256', process.env.JWT_SECRET).update(String(otp)).digest('hex');

const isSelfOrAdmin = (req, id) =>
    req.user && (String(req.user._id) === String(id) || req.user.role === 'admin');

// @desc    Đăng ký người dùng mới
// @route   POST /api/users/register
exports.registerUser = async (req, res) => {
    try {
        const { fullname, email, password, phone } = req.body;

        if (!isString(email) || !isString(password)) {
            return res.status(400).json({ success: false, message: 'Dữ liệu không hợp lệ' });
        }

        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(400).json({ success: false, message: 'Email đã được sử dụng' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Không nhận role từ client: luôn là mặc định của schema
        const user = await User.create({
            fullname,
            email,
            password: hashedPassword,
            phone
        });

        const token = generateToken(user._id, user.role);

        res.status(201).json({
            success: true,
            message: 'Đăng ký thành công',
            token,
            data: {
                _id: user._id,
                fullname: user.fullname,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        sendError(res, error, 'registerUser');
    }
};

// @desc    Đăng nhập
// @route   POST /api/users/login
exports.loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!isString(email) || !isString(password)) {
            return res.status(400).json({ success: false, message: 'Dữ liệu không hợp lệ' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không đúng' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không đúng' });
        }

        const token = generateToken(user._id, user.role);

        res.status(200).json({
            success: true,
            message: 'Đăng nhập thành công',
            token,
            data: {
                _id: user._id,
                fullname: user.fullname,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        sendError(res, error, 'loginUser');
    }
};

// @desc    Lấy thông tin cá nhân (chỉ chính chủ hoặc admin)
// @route   GET /api/users/profile/:id
exports.getUserProfile = async (req, res) => {
    try {
        if (!isSelfOrAdmin(req, req.params.id)) {
            return res.status(403).json({ success: false, message: 'Bạn không có quyền xem tài khoản này' });
        }

        const user = await User.findById(req.params.id).select(HIDDEN_FIELDS);
        if (!user) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
        }
        res.status(200).json({ success: true, data: user });
    } catch (error) {
        sendError(res, error, 'getUserProfile');
    }
};

// @desc    Cập nhật thông tin cá nhân
// @route   PUT /api/users/:id
exports.updateUserProfile = async (req, res) => {
    try {
        const { fullname, phone, avatar } = req.body;

        if (!isSelfOrAdmin(req, req.params.id)) {
            return res.status(403).json({
                success: false,
                message: 'Bạn không có quyền cập nhật tài khoản này'
            });
        }

        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
        }

        if (fullname !== undefined) user.fullname = fullname;
        if (phone !== undefined) user.phone = phone;
        if (avatar !== undefined) user.avatar = avatar;

        const updatedUser = await user.save();

        res.status(200).json({
            success: true,
            message: 'Cập nhật thông tin thành công',
            data: {
                _id: updatedUser._id,
                fullname: updatedUser.fullname,
                email: updatedUser.email,
                phone: updatedUser.phone,
                role: updatedUser.role,
                avatar: updatedUser.avatar
            }
        });
    } catch (error) {
        sendError(res, error, 'updateUserProfile');
    }
};

// @desc    Lấy danh sách tất cả users (Admin)
// @route   GET /api/users
exports.getAllUsers = async (req, res) => {
    try {
        const users = await User.find().select(HIDDEN_FIELDS).sort({ createdAt: -1 });
        res.status(200).json({
            success: true,
            count: users.length,
            data: users
        });
    } catch (error) {
        sendError(res, error, 'getAllUsers');
    }
};

// @desc    Cập nhật role người dùng (Admin)
// @route   PUT /api/users/:id/role
exports.updateUserRole = async (req, res) => {
    try {
        const { role } = req.body;

        if (!role || !['customer', 'admin'].includes(role)) {
            return res.status(400).json({ success: false, message: 'Role không hợp lệ' });
        }

        if (req.user && String(req.user._id) === req.params.id && role !== 'admin') {
            return res.status(400).json({ success: false, message: 'Không thể tự hạ quyền admin' });
        }

        const user = await User.findByIdAndUpdate(
            req.params.id,
            { role },
            { new: true }
        ).select(HIDDEN_FIELDS);

        if (!user) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
        }

        res.status(200).json({ success: true, data: user });
    } catch (error) {
        sendError(res, error, 'updateUserRole');
    }
};

// @desc    Xóa người dùng (Admin)
// @route   DELETE /api/users/:id
exports.deleteUser = async (req, res) => {
    try {
        if (req.user && String(req.user._id) === req.params.id) {
            return res.status(400).json({ success: false, message: 'Không thể tự xóa tài khoản' });
        }

        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy người dùng' });
        }

        await user.deleteOne();
        res.status(200).json({ success: true, message: 'Đã xóa người dùng' });
    } catch (error) {
        sendError(res, error, 'deleteUser');
    }
};

// @desc    Quên mật khẩu (Gửi OTP)
// @route   POST /api/users/forgot-password
exports.forgotPassword = async (req, res) => {
    // Luôn trả cùng một thông báo để không lộ email nào đã đăng ký
    const genericReply = {
        success: true,
        message: 'Nếu email tồn tại trong hệ thống, mã xác thực đã được gửi đến email của bạn.'
    };

    try {
        const { email } = req.body;
        if (!isString(email)) {
            return res.status(400).json({ success: false, message: 'Dữ liệu không hợp lệ' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(200).json(genericReply);
        }

        // OTP 6 số, sinh bằng bộ sinh số ngẫu nhiên an toàn
        const otp = crypto.randomInt(100000, 1000000).toString();

        user.resetPasswordOtp = hashOtp(otp);
        user.resetPasswordOtpExpires = Date.now() + 10 * 60 * 1000;
        await user.save();

        const message = `Bạn đang yêu cầu khôi phục mật khẩu.\n\nMã xác thực (OTP) của bạn là: ${otp}\n\nMã này sẽ hết hạn sau 10 phút.`;
        const htmlMessage = `<p>Bạn đang yêu cầu khôi phục mật khẩu.</p>
                             <p>Mã xác thực (OTP) của bạn là: <strong>${otp}</strong></p>
                             <p>Mã này sẽ hết hạn sau 10 phút.</p>`;

        await sendEmail({
            email: user.email,
            subject: 'Khôi phục mật khẩu (PhoneStore)',
            message,
            htmlMessage
        });

        res.status(200).json(genericReply);
    } catch (error) {
        sendError(res, error, 'forgotPassword');
    }
};

// @desc    Đặt lại mật khẩu với OTP
// @route   POST /api/users/reset-password
exports.resetPassword = async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body;

        if (!isString(email) || !isString(otp) || !isString(newPassword)) {
            return res.status(400).json({ success: false, message: 'Dữ liệu không hợp lệ' });
        }
        if (newPassword.length < MIN_PASSWORD_LENGTH || newPassword.length > MAX_PASSWORD_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Mật khẩu phải từ ${MIN_PASSWORD_LENGTH} đến ${MAX_PASSWORD_LENGTH} ký tự`
            });
        }

        const user = await User.findOne({
            email,
            resetPasswordOtp: hashOtp(otp),
            resetPasswordOtpExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ success: false, message: 'Mã xác thực không hợp lệ hoặc đã hết hạn.' });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);

        user.resetPasswordOtp = null;
        user.resetPasswordOtpExpires = null;
        await user.save();

        res.status(200).json({ success: true, message: 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập.' });
    } catch (error) {
        sendError(res, error, 'resetPassword');
    }
};