/**
 * Tính giá đơn hàng ở phía SERVER.
 * Client chỉ gửi productId + sku + quantity; giá lấy từ database.
 */
const mongoose = require('mongoose');
const Product = require('../models/Product');

const MAX_LINES = 30; // tối đa số dòng sản phẩm trong 1 đơn
const MAX_QTY = 20;   // tối đa số lượng mỗi dòng

const badRequest = (message) => {
    const err = new Error(message);
    err.status = 400;
    return err;
};

async function buildOrderItems(rawItems) {
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
        throw badRequest('Giỏ hàng rỗng');
    }
    if (rawItems.length > MAX_LINES) {
        throw badRequest('Giỏ hàng có quá nhiều sản phẩm');
    }

    for (const raw of rawItems) {
        if (!raw || !mongoose.isValidObjectId(raw.productId)) {
            throw badRequest('Sản phẩm không hợp lệ');
        }
    }

    const ids = [...new Set(rawItems.map((i) => String(i.productId)))];
    const products = await Product.find({ _id: { $in: ids } });
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    let totalAmount = 0;
    const items = [];

    for (const raw of rawItems) {
        const quantity = Number(raw.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
            throw badRequest(`Số lượng phải từ 1 đến ${MAX_QTY}`);
        }

        const product = productMap.get(String(raw.productId));
        if (!product) throw badRequest('Có sản phẩm không còn tồn tại');

        // Tìm phiên bản theo sku; nếu client không gửi sku thì chỉ chấp nhận
        // khi sản phẩm có đúng 1 phiên bản.
        let variant = null;
        if (raw.sku) {
            variant = product.variants.find((v) => v.sku === raw.sku);
        } else if (product.variants.length === 1) {
            variant = product.variants[0];
        }
        if (!variant) throw badRequest(`Không xác định được phiên bản của "${product.name}"`);

        if (typeof variant.stock === 'number' && variant.stock < quantity) {
            throw badRequest(`"${product.name}" không đủ hàng`);
        }
        if (typeof variant.price !== 'number' || variant.price <= 0) {
            throw badRequest(`"${product.name}" chưa có giá`);
        }

        items.push({
            productId: product._id,
            name: product.name,
            quantity,
            price: variant.price,
            sku: variant.sku,
        });
        totalAmount += variant.price * quantity;
    }

    return { items, totalAmount };
}

module.exports = { buildOrderItems };
