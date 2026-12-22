const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  // Liên kết tới người dùng thực hiện đơn hàng
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Ngày đặt hàng
  orderDate: {
    type: Date,
    default: Date.now
  },
  // Mảng các sản phẩm trong đơn hàng
  items: [
    {
      productId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: true
      },
      name: String,
      quantity: { type: Number, required: true },
      price: { type: Number, required: true },
      sku: String
    }
  ],
  // Tổng tiền đơn hàng (do server tính)
  totalAmount: {
    type: Number,
    required: true
  },
  // Địa chỉ giao hàng
  shippingAddress: {
    type: String,
    required: true
  },
  // Phương thức thanh toán (ví dụ: "COD", "VNPay")
  paymentMethod: {
    type: String,
    required: true
  },
  // Trạng thái thanh toán:
  //   unpaid  = chưa thanh toán (COD)
  //   pending = đang chờ VNPay
  //   paid    = VNPay xác nhận đã thanh toán
  //   failed  = VNPay báo thất bại
  paymentStatus: {
    type: String,
    enum: ['unpaid', 'pending', 'paid', 'failed'],
    default: 'unpaid'
  },
  // Trạng thái đơn hàng
  status: {
    type: String,
    default: 'Processing',
    enum: ['Processing', 'Shipped', 'Delivered', 'Cancelled']
  },
  // Mã giao dịch VNPay (chỉ có khi thanh toán qua VNPay)
  vnpayTransactionId: {
    type: String,
    default: null
  }
}, {
  timestamps: true // Tự động tạo createdAt và updatedAt
});

module.exports = mongoose.model('Order', orderSchema);