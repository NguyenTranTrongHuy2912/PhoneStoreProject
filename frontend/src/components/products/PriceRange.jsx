import { formatPrice } from '@/lib/formatters';

const LIMIT = 100_000_000;
const STEP = 500_000;

const clamp = (value) => Math.min(Math.max(value, 0), LIMIT);

// minPrice/maxPrice là chuỗi; '' nghĩa là không giới hạn đầu đó
function PriceRange({ minPrice, maxPrice, onChange, onApply }) {
  const low = clamp(Number(minPrice) || 0);
  const high = maxPrice === '' ? LIMIT : clamp(Number(maxPrice) || 0);
  const lowPercent = (low / LIMIT) * 100;
  const highPercent = (high / LIMIT) * 100;

  const changeLow = (event) => {
    const value = Math.min(Number(event.target.value), high);
    onChange?.('min', value > 0 ? String(value) : '');
  };

  const changeHigh = (event) => {
    const value = Math.max(Number(event.target.value), low);
    onChange?.('max', value < LIMIT ? String(value) : '');
  };

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-bold text-gray-900">Giá</h4>
      <div className="flex flex-wrap justify-between gap-x-2 text-xs font-semibold text-gray-700 tabular-nums">
        <span>{formatPrice(low)}</span>
        <span>{formatPrice(high)}</span>
      </div>

      <div className="price-range">
        <div className="price-range-track">
          <div
            className="price-range-fill"
            style={{ left: `${lowPercent}%`, right: `${100 - highPercent}%` }}
          />
        </div>
        <input
          type="range"
          min="0"
          max={LIMIT}
          step={STEP}
          value={low}
          onChange={changeLow}
          aria-label="Giá thấp nhất"
          aria-valuetext={formatPrice(low)}
          // Khi hai nút chồng nhau ở nửa phải, đưa nút trái lên trên để còn kéo được
          style={{ zIndex: lowPercent > 50 ? 2 : 1 }}
        />
        <input
          type="range"
          min="0"
          max={LIMIT}
          step={STEP}
          value={high}
          onChange={changeHigh}
          aria-label="Giá cao nhất"
          aria-valuetext={formatPrice(high)}
          style={{ zIndex: 1 }}
        />
      </div>

      <button
        type="button"
        onClick={onApply}
        className="w-full bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold py-2 rounded-lg transition-colors"
      >
        Áp dụng
      </button>
    </div>
  );
}

export default PriceRange;