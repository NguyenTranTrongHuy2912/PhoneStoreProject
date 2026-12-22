import api from '@/utils/axios-setup';

/**
 * VNPay Service - Giao tiếp với backend VNPay API
 *
 * Luồng mới: server tự tính tiền từ database.
 * Client chỉ gửi productId + sku + quantity, không gửi giá.
 */
export const vnpayService = {
    /**
     * Tạo đơn (chờ thanh toán) và lấy URL thanh toán VNPay
     */
    createPaymentUrl: async (payload: {
        items: { productId: string; sku?: string; quantity: number }[];
        shippingAddress: string;
        name?: string;
    }): Promise<{ paymentUrl: string; orderId: string; txnRef: string }> => {
        const response = await api.post<{
            success: boolean;
            paymentUrl: string;
            orderId: string;
            txnRef: string;
        }>('/vnpay/create-payment-url', payload);
        return response.data;
    },

    /**
     * Hỏi server đơn đã được VNPay xác nhận thanh toán chưa.
     * Server trả lỗi 400 nếu đơn chưa ở trạng thái "paid".
     */
    confirmOrder: async (payload: { orderId: string }) => {
        const response = await api.post<{ success: boolean; data: any }>(
            '/vnpay/confirm-order',
            payload
        );
        return response.data;
    },
};