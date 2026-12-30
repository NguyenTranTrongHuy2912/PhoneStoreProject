import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { HiOutlineSearch, HiOutlineHeart, HiOutlineShoppingCart, HiOutlineSparkles, HiOutlineUser, HiOutlineLogout } from 'react-icons/hi';
import { useAuthStore } from '@/store/authStore';
import { useCartStore } from '@/store/cartStore';
import { useAuth } from '@/hooks/useAuth';
import AIChatbot from '../chat/AIChatbot';

function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthStore();
  const { logout } = useAuth();
  const { items: cartItems } = useCartStore();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);

  const handleSearch = () => {
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/products?search=${encodeURIComponent(q)}`);
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') handleSearch();
  };

  const navItems = [
    { name: 'Trang chủ', path: '/' },
    { name: 'Sản phẩm', path: '/products' },
    { name: 'Apple', path: '/products?brand=Apple' },
    { name: 'Samsung', path: '/products?brand=Samsung' },
    { name: 'Xiaomi', path: '/products?brand=Xiaomi' },
    { name: 'Phụ kiện', path: '/products?category=accessories' },
  ];

  const handleLogout = () => {
    logout();
    setShowUserMenu(false);
  };

  /**
   * Check if nav item is active based on current location
   */
  const isNavItemActive = (item) => {
    if (item.path === '/') {
      return location.pathname === '/';
    }

    // Extract query params from item path
    const [path, queryString] = item.path.split('?');

    if (location.pathname !== path) {
      return false;
    }

    if (!queryString) {
      return location.search === '';
    }

    // Parse query params
    const itemParams = new URLSearchParams(queryString);
    const currentParams = new URLSearchParams(location.search);

    // Check if all query params match
    for (const [key, value] of itemParams) {
      if (currentParams.get(key) !== value) {
        return false;
      }
    }

    return true;
  };

  return (
    <nav className="w-full border-b border-gray-200 bg-white sticky top-0 z-50">
      {/* Tầng 1: Main Header */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-10 py-4 flex items-center justify-between gap-3">

        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 text-2xl font-bold text-blue-600 shrink-0">
          <img width="32" height="32" src="/favicon.svg" alt="PhoneStore" className="w-8 h-8" />
          <span className="hidden min-[440px]:inline">PhoneStore</span>
        </Link>

        {/* Thanh Tìm kiếm */}
        <div className="flex-1 max-w-2xl mx-12 relative hidden lg:block">
          <div className="relative flex items-center">
            <HiOutlineSearch className="absolute left-4 text-gray-400 text-xl" />
            <input aria-label="Tìm kiếm sản phẩm"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Tìm kiếm tên điện thoại, thương hiệu…"
              className="w-full pl-12 pr-28 py-2.5 bg-gray-50 border border-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-400 transition text-sm"
            />
            <button
              onClick={handleSearch}
              className="absolute right-1.5 bg-blue-500 hover:bg-blue-600 text-white px-5 py-1.5 rounded-full text-sm font-medium transition-colors"
            >
              Tìm kiếm
            </button>
          </div>
        </div>

        {/* Action Icons & Auth */}
        <div className="flex items-center gap-3 sm:gap-8 shrink-0">
          <div className="flex items-center gap-5 text-gray-600">
            <HiOutlineHeart aria-hidden="true" className="hidden sm:block text-2xl text-gray-300" />
            <Link
              to="/cart"
              aria-label={`Giỏ hàng, ${cartItems.length} sản phẩm`}
              className="relative group"
            >
              <HiOutlineShoppingCart className="text-2xl group-hover:text-blue-500 transition-colors" />
              {cartItems.length > 0 && (
                <span className="absolute -top-2 -right-2 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                  {cartItems.length}
                </span>
              )}
            </Link>
          </div>
          <div className="h-6 w-[1px] bg-gray-200 hidden sm:block"></div>
          <div className="flex items-center gap-2 sm:gap-4">
            {user ? (
              // Authenticated user menu
              <div className="relative">
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 text-gray-700 hover:text-blue-600 transition-colors"
                >
                  <HiOutlineUser className="text-2xl" />
                  <span className="hidden sm:inline text-sm font-semibold">{user.fullname}</span>
                </button>

                {/* User Menu Dropdown */}
                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
                    <Link
                      to="/profile"
                      className="flex items-center gap-3 px-4 py-2 text-gray-700 hover:bg-gray-100 transition-colors"
                      onClick={() => setShowUserMenu(false)}
                    >
                      <HiOutlineUser size={18} />
                      <span>Thông tin cá nhân</span>
                    </Link>
                    <Link
                      to="/orders"
                      className="flex items-center gap-3 px-4 py-2 text-gray-700 hover:bg-gray-100 transition-colors"
                      onClick={() => setShowUserMenu(false)}
                    >
                      <HiOutlineShoppingCart size={18} />
                      <span>Đơn hàng của tôi</span>
                    </Link>

                    {user.role === 'admin' && (
                      <>
                        <div className="border-t border-gray-200 my-2"></div>
                        <Link
                          to="/admin/dashboard"
                          className="flex items-center gap-3 px-4 py-2 text-blue-600 hover:bg-blue-50 transition-colors font-semibold"
                          onClick={() => setShowUserMenu(false)}
                        >
                          <HiOutlineSparkles size={18} />
                          <span>Admin Panel</span>
                        </Link>
                      </>
                    )}

                    <div className="border-t border-gray-200 my-2"></div>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-4 py-2 text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <HiOutlineLogout size={18} />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              // Not authenticated
              <>
                <button
                  onClick={() => navigate('/login')}
                  className="text-blue-500 text-sm font-semibold whitespace-nowrap px-3 sm:px-5 py-2.5 rounded-full border border-blue-500 hover:bg-blue-50 transition-colors active:scale-95"
                >
                  Đăng nhập
                </button>
                <button
                  onClick={() => navigate('/register')}
                  className="bg-blue-500 text-white text-sm font-semibold whitespace-nowrap px-3 sm:px-7 py-2.5 rounded-full hover:bg-blue-600 shadow-md transition active:scale-95"
                >
                  Đăng ký
                </button>
              </>
            )}
          </div>
        </div>

      </div>

      {/* Tìm kiếm trên màn hình nhỏ */}
      <div className="lg:hidden px-4 pb-3 flex gap-2">
        <input
          type="search"
          aria-label="Tìm kiếm sản phẩm"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          placeholder="Tìm điện thoại…"
          className="flex-1 min-w-0 px-4 py-2 bg-gray-50 border border-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-400 text-base"
        />
        <button type="button" onClick={handleSearch} className="shrink-0 bg-blue-500 hover:bg-blue-600 text-white px-4 rounded-full text-sm font-medium">
          Tìm
        </button>
      </div>

      {/* Tầng 2: Navigation Links */}
      <div className="border-t border-gray-100 overflow-x-auto no-scrollbar">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-10 flex items-center justify-between gap-5">
          <div className="flex gap-5 sm:gap-12">
            {navItems.map((item) => {
              const isActive = isNavItemActive(item);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`
                    text-base font-bold whitespace-nowrap py-4 sm:py-5 transition-colors relative flex items-center
                    ${isActive
                      ? 'text-blue-600 after:content-[""] after:absolute after:bottom-0 after:left-0 after:w-full after:h-0.5 after:bg-blue-600'
                      : 'text-gray-500 hover:text-blue-500'}
                  `}
                >
                  {item.name}
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            aria-expanded={isChatOpen} 
            onClick={() => setIsChatOpen(!isChatOpen)}
            className="shrink-0 whitespace-nowrap flex items-center gap-2 text-gray-700 font-extrabold cursor-pointer hover:text-blue-600 transition-colors py-4 sm:py-5"
          >
            <HiOutlineSparkles className="text-blue-400 text-xl" />
            <span className="text-base uppercase tracking-wide"> AI Gợi ý</span>
          </button>
        </div>
      </div>

      {/* Chatbot Floating UI */}
      <AIChatbot isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />
    </nav>
  );
}

export default Navbar;