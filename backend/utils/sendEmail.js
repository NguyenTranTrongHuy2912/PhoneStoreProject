const nodemailer = require('nodemailer');

let transporter = null;

// Tạo transporter một lần rồi dùng lại cho các lần gửi sau
const getTransporter = () => {
    if (transporter) return transporter;

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        throw new Error('Thiếu EMAIL_USER hoặc EMAIL_PASS trong biến môi trường');
    }

    const port = Number(process.env.EMAIL_PORT) || 465;

    transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port,
        secure: port === 465, // 465 = SSL; 587 = STARTTLS
        auth: {
            user: process.env.EMAIL_USER,         // VD: your_email@gmail.com
            pass: process.env.EMAIL_PASS,         // Mật khẩu ứng dụng (App Password)
        },
        // Hết thời gian chờ nhanh để request "quên mật khẩu" không treo hàng phút
        // khi máy chủ không kết nối được tới SMTP
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
    });

    return transporter;
};

const sendEmail = async (options) => {
    const mailOptions = {
        from: `"PhoneStore" <${process.env.EMAIL_USER}>`,
        to: options.email,
        subject: options.subject,
        text: options.message,
        html: options.htmlMessage,
    };

    const info = await getTransporter().sendMail(mailOptions);
    console.log('Email sent successfully: %s', info.messageId);
    return info;
};

module.exports = sendEmail;