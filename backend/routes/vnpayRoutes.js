const express = require('express');
const router = express.Router();
const { createPaymentUrl, paymentCallback, paymentIpn, confirmOrder } = require('../controllers/vnpayController');
const { protect } = require('../middleware/auth');

// POST /api/vnpay/create-payment-url
// Tạo đơn (chờ thanh toán) và URL thanh toán VNPay (cần đăng nhập)
router.post('/create-payment-url', protect, createPaymentUrl);

// GET /api/vnpay/callback
// Trình duyệt khách quay về từ VNPay (không cần auth)
router.get('/callback', paymentCallback);

// GET /api/vnpay/ipn
// VNPay gọi từ server của họ (không cần auth, đã kiểm tra chữ ký)
router.get('/ipn', paymentIpn);

// POST /api/vnpay/confirm-order
// Frontend hỏi trạng thái đơn đã thanh toán chưa
router.post('/confirm-order', protect, confirmOrder);

module.exports = router;