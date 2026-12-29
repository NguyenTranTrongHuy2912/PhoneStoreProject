import { useEffect, useState, useCallback } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { HiOutlinePlus, HiOutlineTrash } from 'react-icons/hi';
import AdminModal from './AdminModal';
import ImageUpload from './ImageUpload';
import { useFetch } from '@/hooks/useFetch';
import { categoryService } from '@/services/categoryService';
import { uploadService } from '@/services/uploadService';

const defaultVariant = () => ({ color: '', storage: '', price: '', stock: '', sku: '' });

// Tạo sku dạng "IPHONE-15-PRO-MAX-DEN-256GB" (không dấu, viết hoa)
const toSlug = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const makeSku = (name, color, storage, usedSkus) => {
  const base = [toSlug(name), toSlug(color), toSlug(storage)].filter(Boolean).join('-') || 'SKU';
  let sku = base;
  let n = 2;
  while (usedSkus.has(sku)) sku = `${base}-${n++}`;
  usedSkus.add(sku);
  return sku;
};

/**
 * ProductFormModal — full product create/edit form
 * Props: isOpen, onClose, onSubmit, product (null = create), loading
 */
function ProductFormModal({ isOpen, onClose, onSubmit, product = null, loading = false }) {
  const isEdit = !!product;
  const [images, setImages] = useState(() => product?.images || []);

  // Mở form (hoặc đổi sản phẩm đang sửa) thì nạp lại danh sách ảnh.
  // Điều chỉnh state ngay trong lúc render thay vì dùng useEffect.
  const formKey = isOpen ? (product?._id ?? 'new') : null;
  const [prevFormKey, setPrevFormKey] = useState(formKey);
  if (formKey !== prevFormKey) {
    setPrevFormKey(formKey);
    setImages(product?.images || []);
  }
  const [uploading, setUploading] = useState(false);

  const { data: catData } = useFetch(['admin-categories'], () => categoryService.getAll());
  const categories = catData?.data || [];

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      brand: '',
      category: '',
      description: '',
      variants: [defaultVariant()],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'variants' });

  // Populate form when editing
  useEffect(() => {
    if (isOpen) {
      if (product) {
        reset({
          name: product.name || '',
          brand: product.brand || '',
          category:
            typeof product.category === 'object'
              ? product.category?._id || ''
              : product.category || '',
          description: product.description || '',
          variants:
            product.variants?.length
              ? product.variants.map((v) => ({
                  color: v.color || '',
                  storage: v.storage || '',
                  price: v.price ?? '',
                  stock: v.stock ?? '',
                  sku: v.sku || '', // giữ nguyên sku để giỏ hàng/đơn hàng nhận ra phiên bản
                }))
              : [defaultVariant()],
        });
      } else {
        reset({
          name: '',
          brand: '',
          category: '',
          description: '',
          variants: [defaultVariant()],
        });
      }
    }
  }, [isOpen, product, reset]);

  const handleAddImages = useCallback(
    async (files) => {
      setUploading(true);
      try {
        const urls = await uploadService.uploadMultiple(files);
        setImages((prev) => [...prev, ...urls]);
      } catch {
        // silently handled by upload service
      } finally {
        setUploading(false);
      }
    },
    []
  );

  const handleRemoveImage = useCallback((index) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const onFormSubmit = (data) => {
    const validVariants = data.variants.filter((v) => v.price !== '' && v.price !== null);
    // Phiên bản đã có sku thì giữ nguyên; phiên bản mới thì tự tạo sku không trùng
    const usedSkus = new Set(validVariants.map((v) => (v.sku || '').trim()).filter(Boolean));

    const payload = {
      name: data.name.trim(),
      brand: data.brand.trim(),
      category: data.category || undefined,
      description: data.description.trim(),
      variants: validVariants.map((v) => ({
        color: v.color.trim(),
        storage: v.storage.trim(),
        price: parseFloat(v.price) || 0,
        stock: parseInt(v.stock) || 0,
        sku: (v.sku || '').trim() || makeSku(data.name, v.color, v.storage, usedSkus),
      })),
      images,
    };
    onSubmit(payload);
  };

  return (
    <AdminModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}
      size="xl"
    >
      <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-6">
        {/* Basic info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="product-1" className="text-sm font-semibold text-gray-700">
              Tên sản phẩm <span className="text-red-500">*</span>
            </label>
            <input id="product-1"
              {...register('name', { required: 'Vui lòng nhập tên sản phẩm' })}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-shadow"
              placeholder="iPhone 15 Pro Max"
            />
            {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="product-2" className="text-sm font-semibold text-gray-700">
              Thương hiệu <span className="text-red-500">*</span>
            </label>
            <input id="product-2"
              {...register('brand', { required: 'Vui lòng nhập thương hiệu' })}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-shadow"
              placeholder="Apple"
            />
            {errors.brand && <p className="text-xs text-red-500">{errors.brand.message}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="product-3" className="text-sm font-semibold text-gray-700">Danh mục</label>
            <select id="product-3"
              {...register('category')}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 bg-white"
            >
              <option value="">-- Chọn danh mục --</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="product-4" className="text-sm font-semibold text-gray-700">Mô tả sản phẩm</label>
            <textarea id="product-4"
              {...register('description')}
              rows={3}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-none transition-shadow"
              placeholder="Mô tả chi tiết về sản phẩm..."
            />
          </div>
        </div>

        {/* Variants */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-700">Phiên bản sản phẩm</span>
            <button
              type="button"
              onClick={() => append(defaultVariant())}
              className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
            >
              <HiOutlinePlus /> Thêm phiên bản
            </button>
          </div>

          <div className="space-y-2">
            {/* Header */}
            <div className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 text-xs font-semibold text-gray-400 px-1">
              <span>Màu sắc</span>
              <span>Dung lượng</span>
              <span>Giá (VND) *</span>
              <span>Tồn kho</span>
              <span />
            </div>

            {fields.map((field, index) => (
              <div key={field.id} className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 items-center">
                <input type="hidden" {...register(`variants.${index}.sku`)} />
                <input
                  aria-label={`Màu sắc, phiên bản ${index + 1}`}
                  {...register(`variants.${index}.color`)}
                  placeholder="Đen"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
                <input
                  aria-label={`Dung lượng, phiên bản ${index + 1}`}
                  {...register(`variants.${index}.storage`)}
                  placeholder="256GB"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
                <input
                  aria-label={`Giá (VND), phiên bản ${index + 1}`}
                  {...register(`variants.${index}.price`, { required: index === 0 })}
                  type="number"
                  placeholder="29990000"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
                <input
                  aria-label={`Tồn kho, phiên bản ${index + 1}`}
                  {...register(`variants.${index}.stock`)}
                  type="number"
                  placeholder="10"
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
                <button aria-label="Xóa phiên bản"
                  type="button"
                  onClick={() => fields.length > 1 && remove(index)}
                  disabled={fields.length === 1}
                  className="p-2 text-gray-400 hover:text-red-500 disabled:opacity-30 transition-colors"
                >
                  <HiOutlineTrash />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Image upload */}
        <div className="space-y-2">
          <span className="text-sm font-semibold text-gray-700">Hình ảnh sản phẩm</span>
          <ImageUpload
            images={images}
            onAdd={handleAddImages}
            onRemove={handleRemoveImage}
            uploading={uploading}
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={loading || uploading}
            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-60 shadow-sm"
          >
            {loading ? 'Đang lưu...' : isEdit ? 'Cập nhật sản phẩm' : 'Tạo sản phẩm'}
          </button>
        </div>
      </form>
    </AdminModal>
  );
}

export default ProductFormModal;