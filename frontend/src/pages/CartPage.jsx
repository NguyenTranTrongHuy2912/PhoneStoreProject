import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CartItem from '@/components/cart/CartItem';
import OrderSummary from '@/components/cart/OrderSummary';
import { useCartStore } from '@/store/cartStore';

function CartPage() {
  const navigate = useNavigate();
  const { items, updateQuantity, removeItem, getTotalPrice, getTotalItems } = useCartStore();

  const [removed, setRemoved] = useState(null);

  const remember = (item, index) => setRemoved({ item, index });

  const handleRemove = (item, index) => {
    remember(item, index);
    removeItem(item.productId, item.sku);
  };

  const handleDecrease = (item, index) => {
    if (item.quantity <= 1) remember(item, index);
    updateQuantity(item.productId, item.quantity - 1, item.sku);
  };

  const handleUndo = () => {
    const { item, index } = removed;
    useCartStore.setState((state) => {
      const exists = state.items.some((i) => i.productId === item.productId && i.sku === item.sku);
      if (exists) return state;
      const next = [...state.items];
      next.splice(index, 0, item);
      return { items: next };
    });
    setRemoved(null);
  };

  const undoBar = (
    <div role="status" aria-live="polite">
      {removed && (
        <div className="flex items-center justify-between gap-4 bg-gray-900 text-white text-sm rounded-xl px-4 py-3 text-left">
          <span className="min-w-0 break-words">
            Đã xóa {removed.item.product?.name || removed.item.name || 'sản phẩm'}
          </span>
          <button type="button" onClick={handleUndo} className="shrink-0 font-bold text-blue-300 hover:text-blue-200">
            Hoàn tác
          </button>
        </div>
      )}
    </div>
  );

  if (items.length === 0) {
    return (
      <div className="bg-gray-50 min-h-screen">
        <div className="max-w-[1200px] mx-auto px-10 py-16 text-center space-y-6">
          {undoBar}
          <div className="text-2xl font-bold text-gray-800">Giỏ hàng đang trống</div>
          <p className="text-gray-500">Hãy thêm một vài sản phẩm vào giỏ hàng của bạn.</p>
          <Link
            to="/products"
            className="inline-flex items-center justify-center bg-blue-500 hover:bg-blue-600 text-white font-semibold px-8 py-3 rounded-full"
          >
            Mua sắm ngay
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen">
      <div className="max-w-[1200px] mx-auto px-10 py-10 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900">Giỏ hàng của bạn</h1>
            <span className="text-sm text-gray-500">{items.length} sản phẩm</span>
          </div>

          {undoBar}

          {items.map((item, index) => (
            <CartItem
              key={`${item.productId}-${item.sku ?? ''}`}
              item={item}
              onIncrease={() => updateQuantity(item.productId, item.quantity + 1, item.sku)}
              onDecrease={() => handleDecrease(item, index)}
              onRemove={() => handleRemove(item, index)}
            />
          ))}
        </div>

        <OrderSummary
          items={getTotalItems()}
          subtotal={getTotalPrice()}
          onCheckout={() => navigate('/checkout')}
          buttonLabel="Tiến hành thanh toán"
        />
      </div>
    </div>
  );
}

export default CartPage;