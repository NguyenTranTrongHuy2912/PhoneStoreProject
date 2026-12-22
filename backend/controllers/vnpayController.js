/**
 * VNPay Controller
 * Luồng an toàn:
 *  1. create-payment-url: server tạo đơn (pending), tự tính tiền, trả URL thanh toán
 *  2. callback / ipn: server kiểm tra chữ ký + số tiền, rồi mới đánh dấu "paid"
 *  3. confirm-order: frontend chỉ HỎI trạng thái đơn, không thể tự tạo đơn "đã trả"
 */
const mongoose = require('mongoose');
const VnPayLibrary = require('../utils/vnpayLibrary');
const Order = require('../models/Order');
const { buildOrderItems } = require('../utils/orderPricing');

const frontendUrl = () => process.env.FRONTEND_URL || 'http://localhost:5173';

// Kiểm tra kết quả VNPay trả về và cập nhật đơn (idempotent).
async function applyPaymentResult(query) {
    const result = new VnPayLibrary().getFullResponseData(query, process.env.VNPAY_HASH_SECRET);

    // Sai chữ ký thì getFullResponseData không trả orderId
    if (!result.orderId) {
        return { rspCode: '97', message: 'Invalid signature', paid: false };
    }
    if (!mongoose.isValidObjectId(result.orderId)) {
        return { rspCode: '01', message: 'Order not found', paid: false };
    }

    const order = await Order.findById(result.orderId);
    if (!order) {
        return { rspCode: '01', message: 'Order not found', paid: false };
    }

    // Số tiền VNPay trả về phải đúng bằng tổng tiền đơn trong database
    if (Number(query.vnp_Amount) !== Math.round(order.totalAmount) * 100) {
        return { rspCode: '04', message: 'Invalid amount', paid: false, order };
    }

    // Đã xử lý rồi (callback và IPN có thể cùng đến)
    if (order.paymentStatus !== 'pending') {
        return {
            rspCode: '02',
            message: 'Order already confirmed',
            paid: order.paymentStatus === 'paid',
            order,
        };
    }

    // Chỉ cập nhật nếu đơn vẫn đang pending (tránh xử lý trùng)
    const update = result.success
        ? { paymentStatus: 'paid', vnpayTransactionId: result.transactionId }
        : { paymentStatus: 'failed' };

    const updated = await Order.findOneAndUpdate(
        { _id: order._id, paymentStatus: 'pending' },
        update,
        { new: true }
    );

    return {
        rspCode: '00',
        message: 'Confirm Success',
        paid: result.success,
        order: updated || order,
    };
}

// @desc    Tạo đơn (chờ thanh toán) + URL thanh toán VNPay
// @route   POST /api/vnpay/create-payment-url
// @access  Private
// Body: { items: [{ productId, sku, quantity }], shippingAddress, name }
exports.createPaymentUrl = async (req, res) => {
    try {
        const { items, shippingAddress, name } = req.body;

        if (!shippingAddress || !String(shippingAddress).trim()) {
            return res.status(400).json({ success: false, message: 'Thiếu địa chỉ giao hàng' });
        }

        // Giá lấy từ database, không tin số tiền từ client
        const { items: orderItems, totalAmount } = await buildOrderItems(items);

        const order = await Order.create({
            userId: req.user._id,
            items: orderItems,
            totalAmount,
            shippingAddress,
            paymentMethod: 'VNPay',
            paymentStatus: 'pending',
        });

        const txnRef = String(order._id);
        const pay = new VnPayLibrary();

        const now = new Date();
        const vnTime = new Date(now.toLocaleString('en-US', { timeZone: process.env.VNPAY_TIMEZONE || 'Asia/Ho_Chi_Minh' }));
        const formatDate = (date) => {
            const pad = (n) => String(n).padStart(2, '0');
            return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
        };

        pay.addRequestData('vnp_Version', process.env.VNPAY_VERSION || '2.1.0');
        pay.addRequestData('vnp_Command', process.env.VNPAY_COMMAND || 'pay');
        pay.addRequestData('vnp_TmnCode', process.env.VNPAY_TMN_CODE);
        pay.addRequestData('vnp_Amount', String(Math.round(totalAmount) * 100));
        pay.addRequestData('vnp_CreateDate', formatDate(vnTime));
        pay.addRequestData('vnp_CurrCode', process.env.VNPAY_CURR_CODE || 'VND');
        pay.addRequestData('vnp_IpAddr', VnPayLibrary.getIpAddress(req));
        pay.addRequestData('vnp_Locale', process.env.VNPAY_LOCALE || 'vn');
        pay.addRequestData('vnp_OrderInfo', `${String(name || 'KhachHang').slice(0, 50)} thanh toan don hang ${txnRef}`);
        pay.addRequestData('vnp_OrderType', 'billpayment');
        pay.addRequestData('vnp_ReturnUrl', process.env.VNPAY_RETURN_URL);
        pay.addRequestData('vnp_TxnRef', txnRef);

        const paymentUrl = pay.createRequestUrl(
            process.env.VNPAY_BASE_URL,
            process.env.VNPAY_HASH_SECRET
        );

        res.status(200).json({ success: true, paymentUrl, orderId: txnRef, txnRef });
    } catch (error) {
        if (error.status) {
            return res.status(error.status).json({ success: false, message: error.message });
        }
        console.error('[VNPay] createPaymentUrl error:', error);
        res.status(500).json({ success: false, message: 'Lỗi máy chủ' });
    }
};

// @desc    Trình duyệt khách quay về từ VNPay
// @route   GET /api/vnpay/callback
// @access  Public
exports.paymentCallback = async (req, res) => {
    try {
        const r = await applyPaymentResult(req.query);

        const params = new URLSearchParams({
            success: r.paid ? '1' : '0',
            orderId: r.order ? String(r.order._id) : '',
            responseCode: String(req.query.vnp_ResponseCode || ''),
        });
        res.redirect(`${frontendUrl()}/checkout/vnpay-return?${params.toString()}`);
    } catch (error) {
        console.error('[VNPay] callback error:', error);
        res.redirect(`${frontendUrl()}/checkout/vnpay-return?success=0&responseCode=99`);
    }
};

// @desc    VNPay gọi từ server của họ (cần URL public, đăng ký trong trang quản trị VNPay)
// @route   GET /api/vnpay/ipn
// @access  Public
exports.paymentIpn = async (req, res) => {
    try {
        const r = await applyPaymentResult(req.query);
        res.status(200).json({ RspCode: r.rspCode, Message: r.message });
    } catch (error) {
        console.error('[VNPay] ipn error:', error);
        res.status(200).json({ RspCode: '99', Message: 'Unknown error' });
    }
};

// @desc    Frontend hỏi trạng thái đơn sau khi quay về từ VNPay
// @route   POST /api/vnpay/confirm-order
// @access  Private
// Body: { orderId }
exports.confirmOrder = async (req, res) => {
    try {
        const { orderId } = req.body;
        if (!mongoose.isValidObjectId(orderId)) {
            return res.status(400).json({ success: false, message: 'Mã đơn hàng không hợp lệ' });
        }

        const order = await Order.findOne({ _id: orderId, userId: req.user._id });
        if (!order) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng' });
        }

        if (order.paymentStatus !== 'paid') {
            return res.status(400).json({
                success: false,
                message: 'Đơn hàng chưa được thanh toán',
                paymentStatus: order.paymentStatus,
            });
        }

        res.status(200).json({
            success: true,
            message: 'Đơn hàng VNPay đã thanh toán thành công!',
            data: order,
        });
    } catch (error) {
        console.error('[VNPay] confirmOrder error:', error);
        res.status(500).json({ success: false, message: 'Lỗi máy chủ' });
    }
};