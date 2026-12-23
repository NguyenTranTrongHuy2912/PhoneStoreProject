const { GoogleGenerativeAI } = require('@google/generative-ai');
const Product = require('../models/Product');

const MAX_MESSAGE_LENGTH = 500;
const CONTEXT_TTL_MS = 60 * 1000; // cache danh sách sản phẩm 60 giây

let cachedContext = { text: '', expiresAt: 0 };

async function getProductContext() {
    if (Date.now() < cachedContext.expiresAt) return cachedContext.text;

    const products = await Product.find({}).select('name brand variants specifications').lean();

    let text = 'Danh sách sản phẩm hiện có tại PhoneStore:\n';
    if (products.length === 0) {
        text += 'Hiện tại cửa hàng chưa có sản phẩm nào.\n';
    } else {
        products.forEach((p) => {
            const prices = (p.variants || []).map((v) => v.price).filter((n) => typeof n === 'number');
            const basePrice = prices.length > 0 ? Math.min(...prices) : 'Liên hệ';
            text += `- ${p.name} (Hãng: ${p.brand}): Giá từ ${basePrice} VND. Cấu hình cơ bản: ${p.specifications?.screen || 'N/A'} màn hình, ${p.specifications?.chip || 'N/A'} chip, ${p.specifications?.battery || 'N/A'} pin.\n`;
        });
    }

    cachedContext = { text, expiresAt: Date.now() + CONTEXT_TTL_MS };
    return text;
}

/**
 * Handle AI Chat queries
 * @route POST /api/chat
 * @access Public (có giới hạn tần suất ở chatRoutes)
 */
const handleChat = async (req, res) => {
    try {
        const raw = req.body?.message;

        if (typeof raw !== 'string' || !raw.trim()) {
            return res.status(400).json({ success: false, message: 'Vui lòng cung cấp tin nhắn.' });
        }
        const message = raw.trim();
        if (message.length > MAX_MESSAGE_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Tin nhắn tối đa ${MAX_MESSAGE_LENGTH} ký tự.`,
            });
        }

        if (!process.env.GEMINI_API_KEY) {
            return res.json({
                success: true,
                reply: 'Xin chào! Hiện tại tính năng AI Gợi ý chưa được cấu hình API Key. Quản trị viên vui lòng thêm GEMINI_API_KEY vào biến môi trường để tôi có thể hỗ trợ bạn nhé!',
            });
        }

        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({
            model: 'gemini-2.5-flash',
            generationConfig: { maxOutputTokens: 800 },
        });

        const productContext = await getProductContext();

        const systemPrompt = `
Bạn là một trợ lý ảo tư vấn khách hàng chuyên nghiệp, nhiệt tình của cửa hàng điện thoại PhoneStore.
Nhiệm vụ của bạn là trả lời các câu hỏi của khách hàng, dựa vào dữ liệu sản phẩm của cửa hàng.
Bạn cũng có thể trả lời các câu hỏi giao tiếp xã hội bình thường một cách thân thiện.
Chỉ hỗ trợ các chủ đề liên quan đến cửa hàng và điện thoại; nếu khách hỏi việc khác (viết code, bài luận, v.v.), hãy từ chối lịch sự và đưa cuộc trò chuyện về sản phẩm.
Nếu khách hàng hỏi về một sản phẩm không có trong danh sách, hãy thông báo là cửa hàng chưa kinh doanh sản phẩm đó và gợi ý các sản phẩm cùng hãng hoặc cùng tầm giá.

Dưới đây là thông tin các sản phẩm cửa hàng đang bán:
---
${productContext}
---

Hãy trả lời ngắn gọn, súc tích, thân thiện và format bằng Markdown để hiển thị đẹp mắt (in đậm, danh sách).
Đừng bao giờ nhắc đến việc bạn được cung cấp dữ liệu bằng một đoạn văn bản hay cơ sở dữ liệu.
        `;

        const prompt = `${systemPrompt}\n\nKhách hàng: ${message}\nTrợ lý PhoneStore:`;

        const result = await model.generateContent(prompt);

        res.json({
            success: true,
            reply: result.response.text(),
        });
    } catch (error) {
        console.error('Lỗi khi gọi Gemini API:', error);
        res.status(500).json({
            success: false,
            message: 'Xin lỗi, hệ thống AI đang bận hoặc gặp sự cố. Vui lòng thử lại sau!',
        });
    }
};

module.exports = {
    handleChat
};