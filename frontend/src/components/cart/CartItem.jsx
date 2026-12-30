import { Link } from 'react-router-dom';
import { HiOutlineMinusSm, HiOutlinePlusSm, HiOutlineTrash } from 'react-icons/hi';
import { formatPrice } from '@/lib/formatters';

function CartItem({ item, onIncrease, onDecrease, onRemove }) {
	const product = item.product || {};
	const productId = product?._id || item.productId;
	const imageSrc = product?.images?.[0] || '/logo-grid.svg';
	const name = product?.name || item.name || 'San pham';
	const brand = product?.brand || '';

	return (
		<div className="flex flex-col md:flex-row gap-6 border border-gray-200 rounded-2xl p-5 bg-white">
			<Link
				to={`/products/${productId}`}
				className="w-full md:w-32 h-32 bg-gray-50 rounded-xl flex items-center justify-center"
			>
				<img width="96" height="96" loading="lazy"
					src={imageSrc}
					alt={name}
					className="h-24 w-full object-contain"
					onError={(event) => {
						event.currentTarget.src = '/logo-grid.svg';
					}}
				/>
			</Link>

			<div className="flex-1 space-y-2">
				<div className="flex items-start justify-between gap-4">
					<div>
						<Link to={`/products/${productId}`} className="text-base font-bold text-gray-900 hover:text-blue-600 transition-colors">
							<h3>{name}</h3>
						</Link>
						{brand && <p className="text-xs text-gray-500 uppercase">{brand}</p>}
					</div>
					<button aria-label={`Xóa ${name} khỏi giỏ`}
						type="button"
						onClick={onRemove}
						className="text-sm text-gray-400 hover:text-red-500 transition-colors"
					>
						<HiOutlineTrash />
					</button>
				</div>

				<div className="flex flex-wrap items-center justify-between gap-4">
					<div className="text-blue-600 font-semibold text-lg">
						{formatPrice(item.price)}
					</div>

					<div className="flex items-center gap-3">
						<div className="flex items-center border border-gray-200 rounded-full">
							<button aria-label="Giảm số lượng"
								type="button"
								onClick={onDecrease}
								className="px-3 py-2 text-gray-600"
							>
								<HiOutlineMinusSm />
							</button>
							<span className="px-3 text-sm font-semibold">{item.quantity}</span>
							<button aria-label="Tăng số lượng"
								type="button"
								onClick={onIncrease}
								className="px-3 py-2 text-gray-600"
							>
								<HiOutlinePlusSm />
							</button>
						</div>
						<div className="text-sm text-gray-500">
							{formatPrice(item.price * item.quantity)}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

export default CartItem;