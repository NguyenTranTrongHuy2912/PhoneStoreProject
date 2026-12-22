const Order = require('../models/Order');
const { buildOrderItems } = require('../utils/orderPricing');

const isAdmin = (user) => user.role === 'admin';

const sendError = (res, error, context) => {
    if (error.status) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    if (error.name === 'CastError') {
        return res.status(400).json({ success: false, message: 'ID không hợp lệ' });
    }
    console.error(`[Order] ${context}:`, error);
    return res.status(500).json({ success: false, message: 'Lỗi máy chủ' });
};

// @desc    Tạo đơn hàng mới (COD). VNPay đi qua /api/vnpay/create-payment-url
// @route   POST /api/orders
exports.createOrder = async (req, res) => {
    try {
        const userId = req.user._id;
        const { items, shippingAddress, paymentMethod } = req.body;

        if (!shippingAddress || !String(shippingAddress).trim()) {
            return res.status(400).json({ success: false, message: 'Thiếu địa chỉ giao hàng' });
        }
        if (!paymentMethod) {
            return res.status(400).json({ success: false, message: 'Thiếu phương thức thanh toán' });
        }
        if (paymentMethod === 'VNPay') {
            return res.status(400).json({
                success: false,
                message: 'Thanh toán VNPay phải tạo đơn qua /api/vnpay/create-payment-url'
            });
        }

        // Giá và tổng tiền do server tính, bỏ qua totalAmount từ client
        const { items: orderItems, totalAmount } = await buildOrderItems(items);

        const order = await Order.create({
            userId,
            items: orderItems,
            totalAmount,
            shippingAddress,
            paymentMethod
        });

        res.status(201).json({
            success: true,
            message: 'Đặt hàng thành công!',
            data: order
        });
    } catch (error) {
        sendError(res, error, 'createOrder');
    }
};

// @desc    Lịch sử mua hàng của một User (chỉ chính chủ hoặc admin)
// @route   GET /api/orders/user/:userId
exports.getUserOrders = async (req, res) => {
    try {
        if (req.params.userId !== String(req.user._id) && !isAdmin(req.user)) {
            return res.status(403).json({ success: false, message: 'Không có quyền xem đơn hàng này' });
        }

        const orders = await Order.find({ userId: req.params.userId })
            .populate('userId', 'fullname email phone')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });
    } catch (error) {
        sendError(res, error, 'getUserOrders');
    }
};

// @desc    Chi tiết một đơn hàng (chỉ chủ đơn hoặc admin)
// @route   GET /api/orders/:id
exports.getOrderById = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id)
            .populate('userId', 'fullname email phone')
            .populate('items.productId', 'name images brand');

        if (!order) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng' });
        }

        const ownerId = String(order.userId?._id ?? order.userId);
        if (ownerId !== String(req.user._id) && !isAdmin(req.user)) {
            return res.status(403).json({ success: false, message: 'Không có quyền xem đơn hàng này' });
        }

        res.status(200).json({ success: true, data: order });
    } catch (error) {
        sendError(res, error, 'getOrderById');
    }
};

// @desc    Cập nhật trạng thái đơn hàng (Admin)
// @route   PUT /api/orders/:id/status
exports.updateOrderStatus = async (req, res) => {
    try {
        const { status } = req.body;
        const order = await Order.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true, runValidators: true }
        ).populate('userId', 'fullname email phone')
         .populate('items.productId', 'name images brand');

        if (!order) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng' });
        }

        res.status(200).json({ success: true, data: order });
    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ' });
        }
        sendError(res, error, 'updateOrderStatus');
    }
};

// @desc    Tất cả đơn hàng (Admin). Ẩn các đơn VNPay đang chờ thanh toán.
// @route   GET /api/orders
exports.getAllOrders = async (req, res) => {
    try {
        const orders = await Order.find({ paymentStatus: { $ne: 'pending' } })
            .populate('userId', 'fullname email phone')
            .populate('items.productId', 'name images brand')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });
    } catch (error) {
        sendError(res, error, 'getAllOrders');
    }
};