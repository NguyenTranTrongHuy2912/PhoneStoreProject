/**
 * MIDDLEWARE: Kiểm tra Input (Validation)
 *
 * Mọi trường đều được kiểm tra KIỂU trước khi dùng (.trim(), .replace()...),
 * nên dữ liệu sai kiểu (mảng, object) trả 400 thay vì làm server lỗi 500.
 *
 * Sử dụng:
 *   router.post('/register', validateRegister, registerUser);
 */

const MIN_PASSWORD_LENGTH = 8;   // nên khớp với MIN_PASSWORD_LENGTH trong userController
const MAX_PASSWORD_LENGTH = 72;  // bcrypt chỉ dùng tối đa 72 byte đầu

const isString = (v) => typeof v === 'string';

const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return isString(email) && email.length <= 254 && emailRegex.test(email);
};

// Số điện thoại Việt Nam (10 chữ số)
const isValidPhone = (phone) => {
    return isString(phone) && /^[0-9]{10}$/.test(phone.replace(/\s/g, ''));
};

const bad = (res, message) => res.status(400).json({ success: false, message });

/**
 * Validate Register: fullname, email, password, phone
 */
exports.validateRegister = (req, res, next) => {
    const { fullname, email, password, phone } = req.body || {};

    if (!fullname || !email || !password || !phone) {
        return bad(res, 'Vui lòng cung cấp tất cả các trường: fullname, email, password, phone');
    }
    if (![fullname, email, password, phone].every(isString)) {
        return bad(res, 'Dữ liệu không hợp lệ');
    }
    if (fullname.trim().length < 3 || fullname.length > 100) {
        return bad(res, 'Tên phải từ 3 đến 100 ký tự');
    }
    if (!isValidEmail(email)) {
        return bad(res, 'Email không hợp lệ (ví dụ: user@example.com)');
    }
    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
        return bad(res, `Mật khẩu phải từ ${MIN_PASSWORD_LENGTH} đến ${MAX_PASSWORD_LENGTH} ký tự`);
    }
    if (!isValidPhone(phone)) {
        return bad(res, 'Số điện thoại phải là 10 chữ số');
    }
    next();
};

/**
 * Validate Login: email, password
 */
exports.validateLogin = (req, res, next) => {
    const { email, password } = req.body || {};

    if (!email || !password) {
        return bad(res, 'Vui lòng cung cấp email và mật khẩu');
    }
    if (!isString(email) || !isString(password)) {
        return bad(res, 'Dữ liệu không hợp lệ');
    }
    if (!isValidEmail(email)) {
        return bad(res, 'Email không hợp lệ');
    }
    next();
};

/**
 * Validate Profile Update: fullname, phone (optional)
 */
exports.validateProfile = (req, res, next) => {
    const { fullname, phone } = req.body || {};

    if (fullname !== undefined) {
        if (!isString(fullname) || fullname.trim().length < 3 || fullname.length > 100) {
            return bad(res, 'Tên phải từ 3 đến 100 ký tự');
        }
    }
    if (phone !== undefined && !isValidPhone(phone)) {
        return bad(res, 'Số điện thoại phải là 10 chữ số');
    }
    next();
};

/**
 * Validate Product (Create/Update)
 * name, brand bắt buộc; variants (optional) nếu có phải hợp lệ.
 * Giá nằm trong variants[].price.
 */
exports.validateProduct = (req, res, next) => {
    const { name, brand, variants } = req.body || {};

    if (!name || !brand) {
        return bad(res, 'Vui lòng cung cấp: name và brand');
    }
    if (!isString(name) || !isString(brand)) {
        return bad(res, 'Dữ liệu không hợp lệ');
    }
    if (name.trim().length < 3) {
        return bad(res, 'Tên sản phẩm phải từ 3 ký tự trở lên');
    }
    if (brand.trim().length < 2) {
        return bad(res, 'Tên thương hiệu phải từ 2 ký tự trở lên');
    }

    if (variants !== undefined) {
        if (!Array.isArray(variants) || variants.length === 0) {
            return bad(res, 'variants phải là một mảng và không được rỗng');
        }
        for (let i = 0; i < variants.length; i++) {
            const variant = variants[i];
            if (!variant || typeof variant.price !== 'number' || variant.price <= 0) {
                return bad(res, `Variant [${i}]: price phải là số dương`);
            }
            if (typeof variant.stock !== 'number' || variant.stock < 0) {
                return bad(res, `Variant [${i}]: stock phải là số không âm`);
            }
        }
    }
    next();
};

/**
 * Validate Review: productId, rating, comment
 * userId lấy từ req.user (JWT), không cần trong body
 */
exports.validateReview = (req, res, next) => {
    const { productId, rating, comment } = req.body || {};

    if (!productId || !rating || !comment) {
        return bad(res, 'Vui lòng cung cấp: productId, rating, comment');
    }
    if (!isString(productId) || !isString(comment)) {
        return bad(res, 'Dữ liệu không hợp lệ');
    }
    if (typeof rating !== 'number' || rating < 1 || rating > 5) {
        return bad(res, 'Rating phải từ 1 đến 5 sao');
    }
    if (comment.trim().length < 5 || comment.length > 1000) {
        return bad(res, 'Bình luận phải từ 5 đến 1000 ký tự');
    }
    next();
};

/**
 * Validate Order: items, shippingAddress, paymentMethod
 * Giá và tổng tiền do server tính từ database, nên không bắt client gửi
 * totalAmount / price (nếu client vẫn gửi thì bị bỏ qua).
 */
exports.validateOrder = (req, res, next) => {
    const { items, shippingAddress, paymentMethod } = req.body || {};

    if (!items || !shippingAddress || !paymentMethod) {
        return bad(res, 'Vui lòng cung cấp: items, shippingAddress, paymentMethod');
    }
    if (!Array.isArray(items) || items.length === 0) {
        return bad(res, 'Giỏ hàng không được rỗng');
    }
    if (items.length > 30) {
        return bad(res, 'Giỏ hàng có quá nhiều sản phẩm');
    }
    if (!isString(shippingAddress) || !shippingAddress.trim() || shippingAddress.length > 500) {
        return bad(res, 'Địa chỉ giao hàng không hợp lệ');
    }
    if (!isString(paymentMethod)) {
        return bad(res, 'Phương thức thanh toán không hợp lệ');
    }

    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item || !item.productId) {
            return bad(res, `Item [${i}]: productId là bắt buộc`);
        }
        if (!Number.isInteger(item.quantity) || item.quantity < 1) {
            return bad(res, `Item [${i}]: quantity phải là số nguyên >= 1`);
        }
    }
    next();
};