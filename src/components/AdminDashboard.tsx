import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  ShieldBan,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';
import type {
  AdminCustomer,
  AdminDashboardStats,
  AdminSalesPoint,
  Category,
  Coupon,
  Order,
  OrderStatus,
  Product,
} from '../types';
import { formatINR } from '../types';
import { AdminAuthGate } from './admin/AdminAuthGate';

const ALLOWED_ADMIN_EMAIL = 'iamgokulvanan@gmail.com';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'inventory'
  | 'customers'
  | 'coupons'
  | 'analytics';

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'returned',
];

const STATUS_STYLE: Record<OrderStatus, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  processing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  shipped: 'bg-violet-50 text-violet-700 border-violet-200',
  out_for_delivery: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
  returned: 'bg-stone-100 text-stone-700 border-stone-300',
};

function SalesChart({ points, title }: { points: AdminSalesPoint[]; title: string }) {
  const maxRev = Math.max(1, ...points.map((p) => p.revenue));
  const totalRev = points.reduce((s, p) => s + p.revenue, 0);
  const totalOrd = points.reduce((s, p) => s + p.orders, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-xs font-medium text-stone-500">{title}</p>
        <p className="text-xs text-stone-600 tabular-nums">
          Total: <strong className="text-[#191716]">{formatINR(totalRev)}</strong> · {totalOrd}{' '}
          order(s)
        </p>
      </div>
      <div className="grid gap-3 items-end h-[190px] pt-2" style={{ gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` }}>
        {points.map((pt) => {
          const pct = pt.revenue > 0 ? Math.max(6, Math.round((pt.revenue / maxRev) * 100)) : 4;
          return (
            <div key={pt.label} className="flex flex-col items-center gap-1.5 h-full justify-end group">
              <span className="text-[10px] font-medium text-stone-500 tabular-nums opacity-80 group-hover:opacity-100 group-hover:text-[#191716] truncate max-w-full">
                {pt.revenue > 0 ? formatINR(pt.revenue) : '₹0'}
              </span>
              <div className="w-full max-w-[52px] h-[126px] bg-[#f4efe8] rounded-t-lg overflow-hidden flex items-end">
                <div
                  className={`w-full rounded-t-lg transition-all duration-300 ${
                    pt.revenue > 0
                      ? 'bg-[#191716] group-hover:bg-[#b98a4b]'
                      : 'bg-stone-200'
                  }`}
                  style={{ height: `${pct}%` }}
                />
              </div>
              <span className="text-[11px] font-semibold text-stone-600 truncate max-w-full">
                {pt.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const { user, logout, showToast, refreshCatalog, setActivePage } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [chartRange, setChartRange] = useState<'daily' | 'weekly' | 'monthly'>('monthly');

  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [prodCategoryFilter, setProdCategoryFilter] = useState('all');
  const [prodStockFilter, setProdStockFilter] = useState<'all' | 'in' | 'low' | 'out'>('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [invFilter, setInvFilter] = useState<'all' | 'low' | 'out'>('all');
  const [stockDrafts, setStockDrafts] = useState<Record<string, number>>({});

  // Detail drawers
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<{
    customer: AdminCustomer;
    orders: Order[];
  } | null>(null);

  // Create/Edit product form
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pDiscount, setPDiscount] = useState('');
  const [pCategory, setPCategory] = useState('men');
  const [pBrand, setPBrand] = useState('FashionHub Studio');
  const [pStock, setPStock] = useState('25');
  const [pSizes, setPSizes] = useState('S, M, L, XL');
  const [pColors, setPColors] = useState('Black, Ivory');
  const [pFeatured, setPFeatured] = useState(false);
  const [pTrending, setPTrending] = useState(false);
  const [pFiles, setPFiles] = useState<File[]>([]);
  const [savingProduct, setSavingProduct] = useState(false);

  // Category form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Coupon form
  const [cCode, setCCode] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cType, setCType] = useState<'percentage' | 'fixed'>('percentage');
  const [cValue, setCValue] = useState('');
  const [cMinOrder, setCMinOrder] = useState('999');
  const [cMaxDiscount, setCMaxDiscount] = useState('');
  const [cUsageLimit, setCUsageLimit] = useState('');
  const [cExpiresAt, setCExpiresAt] = useState('');

  const isAuthorizedAdmin =
    Boolean(user) &&
    user?.role === 'admin' &&
    user?.email.toLowerCase() === ALLOWED_ADMIN_EMAIL;

  const loadAll = useCallback(async () => {
    if (!isAuthorizedAdmin) return;
    setLoading(true);
    try {
      const [dashRes, prodRes, catRes, ordRes, cpnRes, usrRes] = await Promise.all([
        api.getAdminDashboard(),
        api.getAdminProducts(),
        api.getCategories(),
        api.getAdminOrders(),
        api.adminListCoupons(),
        api.getAdminUsers(),
      ]);
      setStats(dashRes.data);
      setProducts(prodRes.data);
      setCategories(catRes.data);
      setOrders(ordRes.data);
      setCoupons(cpnRes.data);
      setCustomers(usrRes.data);
      const drafts: Record<string, number> = {};
      for (const p of prodRes.data) drafts[p.id] = p.stock;
      setStockDrafts(drafts);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const query = globalSearch.trim().toLowerCase();

  const filteredProducts = useMemo(
    () =>
      products.filter((p) => {
        if (prodCategoryFilter !== 'all' && p.category !== prodCategoryFilter) return false;
        if (prodStockFilter === 'in' && p.stock <= 10) return false;
        if (prodStockFilter === 'low' && (p.stock <= 0 || p.stock > 10)) return false;
        if (prodStockFilter === 'out' && p.stock > 0) return false;
        if (
          query &&
          !p.name.toLowerCase().includes(query) &&
          !p.brand.toLowerCase().includes(query) &&
          !p.category.toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      }),
    [products, prodCategoryFilter, prodStockFilter, query]
  );

  const filteredOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (orderStatusFilter !== 'all' && o.orderStatus !== orderStatusFilter) return false;
        if (
          query &&
          !o.orderNumber.toLowerCase().includes(query) &&
          !o.shippingAddress.fullName.toLowerCase().includes(query) &&
          !o.shippingAddress.city.toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      }),
    [orders, orderStatusFilter, query]
  );

  const filteredInventory = useMemo(
    () =>
      products.filter((p) => {
        if (invFilter === 'low' && (p.stock <= 0 || p.stock > 10)) return false;
        if (invFilter === 'out' && p.stock > 0) return false;
        if (
          query &&
          !p.name.toLowerCase().includes(query) &&
          !p.category.toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      }),
    [products, invFilter, query]
  );

  const filteredCustomers = useMemo(
    () =>
      customers.filter((c) => {
        if (
          query &&
          !c.name.toLowerCase().includes(query) &&
          !c.email.toLowerCase().includes(query) &&
          !(c.phone || '').toLowerCase().includes(query)
        ) {
          return false;
        }
        return true;
      }),
    [customers, query]
  );

  if (!isAuthorizedAdmin || !user) {
    return <AdminAuthGate />;
  }

  const resetProductForm = () => {
    setEditingProductId(null);
    setPName('');
    setPDesc('');
    setPPrice('');
    setPDiscount('');
    setPCategory(categories[0]?.slug || 'men');
    setPBrand('FashionHub Studio');
    setPStock('25');
    setPSizes('S, M, L, XL');
    setPColors('Black, Ivory');
    setPFeatured(false);
    setPTrending(false);
    setPFiles([]);
  };

  const startEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setPName(p.name);
    setPDesc(p.description);
    setPPrice(String(p.price));
    setPDiscount(p.discountPrice ? String(p.discountPrice) : '');
    setPCategory(p.category);
    setPBrand(p.brand);
    setPStock(String(p.stock));
    setPSizes(p.sizes.join(', '));
    setPColors(p.colors.join(', '));
    setPFeatured(Boolean(p.featured));
    setPTrending(Boolean(p.trending));
    setPFiles([]);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(pPrice) <= 0) {
      showToast('Price must be greater than 0.', 'error');
      return;
    }
    if (pDiscount && Number(pDiscount) >= Number(pPrice)) {
      showToast('Discount price must be less than regular price.', 'error');
      return;
    }
    setSavingProduct(true);
    try {
      const fd = new FormData();
      fd.append('name', pName.trim());
      fd.append('description', pDesc.trim());
      fd.append('price', pPrice);
      fd.append('discountPrice', pDiscount);
      fd.append('category', pCategory);
      fd.append('brand', pBrand.trim());
      fd.append('stock', pStock);
      fd.append('sizes', pSizes);
      fd.append('colors', pColors);
      fd.append('featured', String(pFeatured));
      fd.append('trending', String(pTrending));
      for (const file of pFiles) fd.append('images', file);

      if (editingProductId) {
        await api.updateProduct(editingProductId, fd);
        showToast('Product updated successfully.');
      } else {
        await api.createProduct(fd);
        showToast('Product published to catalog.');
      }
      resetProductForm();
      await Promise.all([loadAll(), refreshCatalog()]);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleOutOfStock = async (p: Product) => {
    try {
      const nextStock = p.stock > 0 ? 0 : 20;
      await api.updateAdminProductStock(p.id, nextStock);
      await Promise.all([loadAll(), refreshCatalog()]);
      showToast(nextStock === 0 ? `Marked "${p.name}" Out of Stock.` : `Restocked "${p.name}" to 20.`, 'info');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleSaveStock = async (productId: string, nextStock: number) => {
    try {
      await api.updateAdminProductStock(productId, Math.max(0, Math.floor(nextStock)));
      await Promise.all([loadAll(), refreshCatalog()]);
      showToast('Stock updated.');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    try {
      await api.deleteProduct(id);
      await Promise.all([loadAll(), refreshCatalog()]);
      showToast(`Deleted "${name}".`, 'info');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCategory({ name: catName.trim(), description: catDesc.trim() });
      setCatName('');
      setCatDesc('');
      await Promise.all([loadAll(), refreshCatalog()]);
      showToast('Category created.');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await api.deleteCategory(id);
      await Promise.all([loadAll(), refreshCatalog()]);
      showToast('Category deleted.', 'info');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      const res = await api.updateAdminOrderStatus(orderId, status);
      if (selectedOrder?.id === orderId) setSelectedOrder(res.data);
      await Promise.all([loadAll(), refreshCatalog()]);
      showToast(`Order status updated to ${status.replace(/_/g, ' ')}.`);
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleInspectCustomer = async (customer: AdminCustomer) => {
    try {
      const res = await api.getAdminCustomerOrders(customer.id);
      setSelectedCustomer({ customer, orders: res.data.orders });
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleToggleBlockCustomer = async (customer: AdminCustomer) => {
    try {
      const nextBlocked = !customer.isBlocked;
      await api.toggleAdminCustomerBlocked(customer.id, nextBlocked);
      await loadAll();
      if (selectedCustomer?.customer.id === customer.id) {
        setSelectedCustomer({
          ...selectedCustomer,
          customer: { ...customer, isBlocked: nextBlocked },
        });
      }
      showToast(
        nextBlocked ? `Suspended ${customer.email}.` : `Reactivated ${customer.email}.`,
        nextBlocked ? 'info' : 'success'
      );
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      await api.deleteAdminUser(userId);
      if (selectedCustomer?.customer.id === userId) setSelectedCustomer(null);
      await loadAll();
      showToast('Customer removed.', 'info');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.adminCreateCoupon({
        code: cCode.trim().toUpperCase(),
        description: cDesc.trim(),
        discountType: cType,
        discountValue: Number(cValue),
        minOrderAmount: Number(cMinOrder) || 0,
        maxDiscount: cMaxDiscount ? Number(cMaxDiscount) : null,
        usageLimit: cUsageLimit ? Number(cUsageLimit) : null,
        expiresAt: cExpiresAt || null,
      });
      setCCode('');
      setCDesc('');
      setCValue('');
      setCMaxDiscount('');
      setCUsageLimit('');
      setCExpiresAt('');
      await loadAll();
      showToast('Coupon created.');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleToggleCoupon = async (coupon: Coupon) => {
    try {
      await api.adminToggleCoupon(coupon.id, !coupon.active);
      await loadAll();
      showToast(`Coupon ${coupon.code} ${coupon.active ? 'paused' : 'activated'}.`, 'info');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    try {
      await api.adminDeleteCoupon(id);
      await loadAll();
      showToast('Coupon deleted.', 'info');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleExport = async (type: 'orders' | 'inventory' | 'customers') => {
    try {
      await api.downloadAdminReportCsv(type);
      showToast(`Exported ${type} report (CSV).`);
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const navItems: Array<{
    key: AdminTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'products', label: 'Products', icon: <Package className="w-4 h-4" /> },
    { key: 'categories', label: 'Categories', icon: <FolderTree className="w-4 h-4" /> },
    {
      key: 'orders',
      label: 'Orders',
      icon: <ShoppingBag className="w-4 h-4" />,
      badge: stats?.pendingOrders || 0,
    },
    {
      key: 'inventory',
      label: 'Inventory',
      icon: <Boxes className="w-4 h-4" />,
      badge: (stats?.lowStockCount || 0) + (stats?.outOfStockCount || 0),
    },
    { key: 'customers', label: 'Customers', icon: <Users className="w-4 h-4" /> },
    { key: 'coupons', label: 'Coupons', icon: <Tag className="w-4 h-4" /> },
    { key: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
  ];

  const activeChartPoints =
    chartRange === 'daily'
      ? stats?.dailySales || []
      : chartRange === 'weekly'
      ? stats?.weeklySales || []
      : stats?.monthlyRevenue || [];

  const notifCount = stats?.notifications?.length || 0;

  return (
    <div className="min-h-screen flex bg-[#f6f4f1] text-[#191716] flex-1">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Dark Charcoal Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 lg:z-20 h-[100dvh] w-[248px] shrink-0 bg-[#161413] text-stone-300 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-[64px] px-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#b98a4b] text-white font-display font-bold text-sm flex items-center justify-center">
              FH
            </span>
            <div>
              <p className="font-display text-base font-bold text-white leading-none">
                Fashion<span className="text-[#d4a562]">Hub</span>
              </p>
              <p className="text-[10px] uppercase tracking-widest text-stone-400 mt-0.5">
                Admin Suite
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 text-stone-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors ${
                  active
                    ? 'bg-white/12 text-white shadow-sm border-l-2 border-[#d4a562]'
                    : 'text-stone-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className={active ? 'text-[#d4a562]' : ''}>{item.icon}</span>
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#b98a4b]/25 text-[#f0c78b] tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1">
          <button
            type="button"
            onClick={() => setActivePage('home')}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-stone-300 hover:text-white hover:bg-white/5"
          >
            <ExternalLink className="w-4 h-4" />
            View Live Storefront
          </button>
          <button
            type="button"
            onClick={() => {
              logout();
              setActivePage('home');
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-red-300 hover:text-red-200 hover:bg-red-500/10"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top White Navigation Bar */}
        <header className="sticky top-0 z-10 h-[64px] bg-white border-b border-stone-200 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden w-9 h-9 rounded-lg border border-stone-200 flex items-center justify-center text-[#191716]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1 max-w-[360px]">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder={`Search ${tab}...`}
                className="w-full h-9 pl-9 pr-3 rounded-full bg-[#f5f3f0] text-sm text-[#191716] placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#b98a4b]/60"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center text-[#191716]"
              >
                <Bell className="w-4.5 h-4.5" />
                {notifCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[#d92d20] text-white text-[9.5px] font-bold flex items-center justify-center tabular-nums">
                    {notifCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[300px] sm:w-[340px] bg-white rounded-2xl border border-stone-200 shadow-xl overflow-hidden z-30">
                  <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#191716]">Live Alerts</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-stone-400 hover:text-[#191716]"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-[300px] overflow-y-auto divide-y divide-stone-100">
                    {!stats?.notifications?.length ? (
                      <p className="p-4 text-xs text-stone-500 text-center">All clear — no alerts.</p>
                    ) : (
                      stats.notifications.map((n) => (
                        <div key={n.id} className="p-3.5 hover:bg-stone-50">
                          <p className="text-xs font-semibold text-[#191716] flex items-center gap-1.5">
                            {n.type === 'out_of_stock' ? (
                              <AlertTriangle className="w-3.5 h-3.5 text-[#d92d20] shrink-0" />
                            ) : n.type === 'low_stock' ? (
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            ) : (
                              <ShoppingBag className="w-3.5 h-3.5 text-[#b98a4b] shrink-0" />
                            )}
                            <span className="truncate">{n.title}</span>
                          </p>
                          <p className="text-[11px] text-stone-500 mt-0.5 pl-5">{n.detail}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile */}
            <div className="flex items-center gap-2 pl-2 border-l border-stone-200">
              <span className="w-8 h-8 rounded-full bg-[#191716] text-white text-xs font-bold flex items-center justify-center uppercase">
                {user.name.slice(0, 1)}
              </span>
              <div className="hidden sm:block leading-tight">
                <p className="text-xs font-semibold text-[#191716]">{user.name}</p>
                <p className="text-[10.5px] text-stone-500">Administrator</p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="p-4 sm:p-6 lg:p-8 space-y-6 flex-1 max-w-[1440px] w-full mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl sm:text-[28px] font-bold text-[#191716] capitalize">
                {tab === 'overview' ? 'Dashboard Overview' : tab}
              </h1>
              <p className="text-xs text-stone-500 mt-0.5">
                Live PostgreSQL store metrics · Last synced just now
              </p>
            </div>
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="h-9 px-4 rounded-full bg-white border border-stone-300 text-xs font-semibold text-[#191716] hover:bg-stone-50"
            >
              {loading ? 'Refreshing...' : 'Refresh Data'}
            </button>
          </div>

          {loading && !stats ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-24 rounded-2xl bg-white border border-stone-200 animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {/* OVERVIEW */}
              {tab === 'overview' && stats && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { label: 'Total Revenue', value: formatINR(stats.totalRevenue), accent: 'text-[#191716]' },
                      { label: 'Total Orders', value: String(stats.totalOrders), accent: 'text-[#191716]' },
                      { label: 'Total Products', value: String(stats.totalProducts), accent: 'text-[#191716]' },
                      { label: 'Total Customers', value: String(stats.totalUsers), accent: 'text-[#191716]' },
                      { label: 'Pending Orders', value: String(stats.pendingOrders), accent: 'text-amber-700' },
                      { label: 'Delivered Orders', value: String(stats.deliveredOrders), accent: 'text-emerald-700' },
                      { label: 'Cancelled Orders', value: String(stats.cancelledOrders), accent: 'text-red-700' },
                      { label: 'Returned Orders', value: String(stats.returnedOrders), accent: 'text-stone-600' },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="bg-white border border-stone-200 rounded-2xl p-5 hover:shadow-sm transition-shadow"
                      >
                        <p className="text-xs font-medium text-stone-500">{kpi.label}</p>
                        <p className={`mt-2 font-display text-2xl sm:text-[28px] font-bold tabular-nums ${kpi.accent}`}>
                          {kpi.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                    {/* Sales Chart */}
                    <div className="xl:col-span-2 bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-display text-lg font-bold text-[#191716]">
                          Sales Performance
                        </h2>
                        <div className="flex gap-1 p-1 bg-stone-100 rounded-lg">
                          {(['daily', 'weekly', 'monthly'] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setChartRange(r)}
                              className={`px-3 py-1 rounded-md text-xs font-semibold capitalize ${
                                chartRange === r
                                  ? 'bg-white text-[#191716] shadow-sm'
                                  : 'text-stone-600'
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>
                      <SalesChart
                        points={activeChartPoints}
                        title={
                          chartRange === 'daily'
                            ? 'Daily revenue (last 7 days)'
                            : chartRange === 'weekly'
                            ? 'Weekly revenue (last 4 weeks)'
                            : 'Monthly revenue (last 6 months)'
                        }
                      />
                    </div>

                    {/* Top-Selling Products */}
                    <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
                      <h2 className="font-display text-lg font-bold text-[#191716]">
                        Top-Selling Products
                      </h2>
                      {stats.topProducts.length === 0 ? (
                        <p className="text-xs text-stone-500 py-8 text-center">
                          No completed sales yet. Top performers appear automatically as orders come in.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {stats.topProducts.map((tp) => (
                            <div key={tp.productId} className="flex items-center gap-3">
                              <img
                                src={tp.image}
                                alt={tp.name}
                                className="w-11 h-11 rounded-lg object-cover bg-stone-100 shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-[#191716] truncate">
                                  {tp.name}
                                </p>
                                <p className="text-[11px] text-stone-500 tabular-nums">
                                  {tp.unitsSold} sold · Stock {tp.stock}
                                </p>
                              </div>
                              <span className="text-xs font-bold text-[#191716] tabular-nums">
                                {formatINR(tp.revenue)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Recent Orders */}
                  <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between">
                      <h2 className="font-display text-lg font-bold text-[#191716]">
                        Recent Orders
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('orders')}
                        className="text-xs font-semibold text-[#9c7138] hover:underline"
                      >
                        Manage all orders →
                      </button>
                    </div>
                    {stats.recentOrders.length === 0 ? (
                      <p className="py-10 text-center text-sm text-stone-500">
                        No orders placed yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[640px] text-sm text-left">
                          <thead className="bg-[#f8f5f1] text-xs font-semibold text-stone-600">
                            <tr>
                              <th className="px-5 py-3">Order</th>
                              <th className="px-5 py-3">Customer</th>
                              <th className="px-5 py-3">Payment</th>
                              <th className="px-5 py-3">Status</th>
                              <th className="px-5 py-3 text-right">Total</th>
                              <th className="px-5 py-3 text-right">View</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100 tabular-nums">
                            {stats.recentOrders.map((o) => (
                              <tr key={o.id} className="hover:bg-stone-50">
                                <td className="px-5 py-3 font-semibold text-[#191716]">
                                  {o.orderNumber}
                                </td>
                                <td className="px-5 py-3 text-stone-600">
                                  {o.shippingAddress.fullName}
                                </td>
                                <td className="px-5 py-3 capitalize text-stone-600">
                                  {o.paymentMethod} · {o.paymentStatus}
                                </td>
                                <td className="px-5 py-3">
                                  <span
                                    className={`text-[11px] font-semibold capitalize px-2.5 py-0.5 rounded-full border ${STATUS_STYLE[o.orderStatus]}`}
                                  >
                                    {o.orderStatus.replace(/_/g, ' ')}
                                  </span>
                                </td>
                                <td className="px-5 py-3 text-right font-semibold text-[#191716]">
                                  {formatINR(o.totalAmount)}
                                </td>
                                <td className="px-5 py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedOrder(o)}
                                    className="p-1.5 text-stone-500 hover:text-[#191716]"
                                    aria-label={`View ${o.orderNumber}`}
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* PRODUCTS */}
              {tab === 'products' && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
                  <form
                    onSubmit={handleSaveProduct}
                    className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-lg font-bold text-[#191716] flex items-center gap-2">
                        <Plus className="w-4 h-4 text-[#b98a4b]" />
                        {editingProductId ? 'Edit Product' : 'Add Product'}
                      </h2>
                      {editingProductId && (
                        <button
                          type="button"
                          onClick={resetProductForm}
                          className="text-xs text-stone-500 hover:underline"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                    <input
                      required
                      placeholder="Product name"
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                    />
                    <textarea
                      required
                      rows={3}
                      minLength={10}
                      placeholder="Product description (10+ chars)"
                      value={pDesc}
                      onChange={(e) => setPDesc(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        required
                        type="number"
                        min={1}
                        placeholder="Price (₹)"
                        value={pPrice}
                        onChange={(e) => setPPrice(e.target.value)}
                        className="h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                      />
                      <input
                        type="number"
                        min={1}
                        placeholder="Discount ₹"
                        value={pDiscount}
                        onChange={(e) => setPDiscount(e.target.value)}
                        className="h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <select
                        value={pCategory}
                        onChange={(e) => setPCategory(e.target.value)}
                        className="h-10 px-2.5 rounded-xl border border-stone-300 text-sm bg-white"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.slug}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        required
                        type="number"
                        min={0}
                        placeholder="Stock qty"
                        value={pStock}
                        onChange={(e) => setPStock(e.target.value)}
                        className="h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                      />
                    </div>
                    <input
                      placeholder="Brand"
                      value={pBrand}
                      onChange={(e) => setPBrand(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                    />
                    <input
                      placeholder="Sizes (comma separated)"
                      value={pSizes}
                      onChange={(e) => setPSizes(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                    />
                    <input
                      placeholder="Colors (comma separated)"
                      value={pColors}
                      onChange={(e) => setPColors(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                    />
                    <div className="flex items-center gap-4 text-xs text-stone-700 pt-1">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pFeatured}
                          onChange={(e) => setPFeatured(e.target.checked)}
                          className="accent-[#b98a4b]"
                        />
                        Featured
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={pTrending}
                          onChange={(e) => setPTrending(e.target.checked)}
                          className="accent-[#b98a4b]"
                        />
                        Trending
                      </label>
                    </div>
                    <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-stone-400 bg-stone-50 text-xs text-stone-600 cursor-pointer hover:border-[#b98a4b]">
                      <Upload className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {pFiles.length > 0
                          ? `${pFiles.length} image(s) selected`
                          : 'Upload multiple images (JPG/PNG/WebP)'}
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => setPFiles(Array.from(e.target.files || []))}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={savingProduct}
                      className="w-full h-10 rounded-full bg-[#191716] hover:bg-[#2f2a27] disabled:opacity-60 text-white text-sm font-semibold"
                    >
                      {savingProduct
                        ? 'Saving...'
                        : editingProductId
                        ? 'Update Product'
                        : 'Publish Product'}
                    </button>
                  </form>

                  <div className="xl:col-span-2 space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={prodCategoryFilter}
                        onChange={(e) => setProdCategoryFilter(e.target.value)}
                        className="h-9 px-3 rounded-xl border border-stone-300 bg-white text-xs font-medium"
                      >
                        <option value="all">All Categories</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.slug}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={prodStockFilter}
                        onChange={(e) => setProdStockFilter(e.target.value as 'all' | 'in' | 'low' | 'out')}
                        className="h-9 px-3 rounded-xl border border-stone-300 bg-white text-xs font-medium"
                      >
                        <option value="all">All Stock</option>
                        <option value="in">In Stock (&gt;10)</option>
                        <option value="low">Low Stock (1-10)</option>
                        <option value="out">Out of Stock (0)</option>
                      </select>
                    </div>

                    <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto">
                      <table className="w-full min-w-[640px] text-sm text-left">
                        <thead className="bg-[#f8f5f1] text-xs font-semibold text-stone-600">
                          <tr>
                            <th className="px-4 py-3">Product</th>
                            <th className="px-4 py-3">Category</th>
                            <th className="px-4 py-3 text-right">Price</th>
                            <th className="px-4 py-3 text-right">Stock</th>
                            <th className="px-4 py-3">Flags</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 tabular-nums">
                          {filteredProducts.map((p) => (
                            <tr key={p.id} className="hover:bg-stone-50">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={p.images[0]}
                                    alt={p.name}
                                    className="w-10 h-10 rounded-lg object-cover bg-stone-100 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-semibold text-[#191716] truncate max-w-[190px]">
                                      {p.name}
                                    </p>
                                    <p className="text-[11px] text-stone-500">{p.brand}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 capitalize text-stone-600">{p.category}</td>
                              <td className="px-4 py-3 text-right font-semibold">
                                {formatINR(p.discountPrice ?? p.price)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <span
                                  className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                    p.stock <= 0
                                      ? 'bg-red-50 text-red-700'
                                      : p.stock <= 10
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  {p.stock}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() => handleToggleOutOfStock(p)}
                                  className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-stone-200 hover:bg-stone-100"
                                >
                                  {p.stock > 0 ? 'Mark OOS' : 'Restock'}
                                </button>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => startEditProduct(p)}
                                    aria-label={`Edit ${p.name}`}
                                    className="p-1.5 rounded-lg text-stone-500 hover:text-[#191716] hover:bg-stone-100"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(p.id, p.name)}
                                    aria-label={`Delete ${p.name}`}
                                    className="p-1.5 rounded-lg text-stone-400 hover:text-[#d92d20] hover:bg-red-50"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* CATEGORIES */}
              {tab === 'categories' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                  <form
                    onSubmit={handleCreateCategory}
                    className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3"
                  >
                    <h2 className="font-display text-lg font-bold text-[#191716]">Add Category</h2>
                    <input
                      required
                      placeholder="Category name (e.g. Ethnic)"
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                    />
                    <input
                      placeholder="Short description"
                      value={catDesc}
                      onChange={(e) => setCatDesc(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                    />
                    <button
                      type="submit"
                      className="w-full h-10 rounded-full bg-[#191716] text-white text-sm font-semibold"
                    >
                      Create Category
                    </button>
                  </form>
                  <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {categories.map((cat) => (
                      <div
                        key={cat.id}
                        className="bg-white p-4 rounded-2xl border border-stone-200 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-semibold text-[#191716]">{cat.name}</p>
                          <p className="text-xs text-stone-500">
                            /{cat.slug} · {products.filter((p) => p.category === cat.slug).length} items
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat.id)}
                          aria-label={`Delete ${cat.name}`}
                          className="p-1.5 text-stone-400 hover:text-[#d92d20]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ORDERS */}
              {tab === 'orders' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {(['all', ...ORDER_STATUSES] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setOrderStatusFilter(s)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                          orderStatusFilter === s
                            ? 'bg-[#191716] text-white'
                            : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        {s.replace(/_/g, ' ')}
                      </button>
                    ))}
                  </div>

                  <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto">
                    {filteredOrders.length === 0 ? (
                      <p className="py-12 text-center text-sm text-stone-500">No matching orders.</p>
                    ) : (
                      <table className="w-full min-w-[700px] text-sm text-left">
                        <thead className="bg-[#f8f5f1] text-xs font-semibold text-stone-600">
                          <tr>
                            <th className="px-4 py-3">Order</th>
                            <th className="px-4 py-3">Customer</th>
                            <th className="px-4 py-3">Items</th>
                            <th className="px-4 py-3">Payment</th>
                            <th className="px-4 py-3 text-right">Total</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 tabular-nums">
                          {filteredOrders.map((o) => (
                            <tr key={o.id} className="hover:bg-stone-50">
                              <td className="px-4 py-3 font-semibold text-[#191716]">
                                {o.orderNumber}
                              </td>
                              <td className="px-4 py-3 text-stone-600">
                                {o.shippingAddress.fullName}
                                <span className="block text-[11px] text-stone-400">
                                  {o.shippingAddress.city}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-stone-600">
                                {o.products.reduce((s, i) => s + i.quantity, 0)} item(s)
                              </td>
                              <td className="px-4 py-3 capitalize text-stone-600">
                                {o.paymentMethod} · {o.paymentStatus}
                              </td>
                              <td className="px-4 py-3 text-right font-semibold text-[#191716]">
                                {formatINR(o.totalAmount)}
                              </td>
                              <td className="px-4 py-3">
                                <select
                                  aria-label={`Status for order ${o.orderNumber}`}
                                  value={o.orderStatus}
                                  onChange={(e) => handleOrderStatus(o.id, e.target.value as OrderStatus)}
                                  className={`h-8 px-2 rounded-lg border text-xs font-semibold capitalize ${STATUS_STYLE[o.orderStatus]}`}
                                >
                                  {ORDER_STATUSES.map((s) => (
                                    <option key={s} value={s} className="bg-white text-[#191716]">
                                      {s.replace(/_/g, ' ')}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrder(o)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#9c7138] hover:underline"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  View
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}

              {/* INVENTORY */}
              {tab === 'inventory' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                    <div className="bg-white border border-stone-200 rounded-2xl p-4">
                      <p className="text-xs text-stone-500">Total SKUs</p>
                      <p className="font-display text-2xl font-bold mt-1 tabular-nums">{products.length}</p>
                    </div>
                    <div className="bg-white border border-stone-200 rounded-2xl p-4">
                      <p className="text-xs text-stone-500">Healthy Stock</p>
                      <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                        {products.filter((p) => p.stock > 10).length}
                      </p>
                    </div>
                    <div className="bg-white border border-stone-200 rounded-2xl p-4">
                      <p className="text-xs text-stone-500">Low Stock (1-10)</p>
                      <p className="font-display text-2xl font-bold text-amber-600 mt-1 tabular-nums">
                        {products.filter((p) => p.stock > 0 && p.stock <= 10).length}
                      </p>
                    </div>
                    <div className="bg-white border border-stone-200 rounded-2xl p-4">
                      <p className="text-xs text-stone-500">Out of Stock</p>
                      <p className="font-display text-2xl font-bold text-[#d92d20] mt-1 tabular-nums">
                        {products.filter((p) => p.stock <= 0).length}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex gap-1.5">
                      {(['all', 'low', 'out'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setInvFilter(f)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize ${
                            invFilter === f
                              ? 'bg-[#191716] text-white'
                              : 'bg-white border border-stone-200 text-stone-600'
                          }`}
                        >
                          {f === 'low' ? 'Low Stock' : f === 'out' ? 'Out of Stock' : 'All'}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExport('inventory')}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#191716] text-white text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export Inventory CSV
                    </button>
                  </div>

                  <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto">
                    <table className="w-full min-w-[640px] text-sm text-left">
                      <thead className="bg-[#f8f5f1] text-xs font-semibold text-stone-600">
                        <tr>
                          <th className="px-4 py-3">Product</th>
                          <th className="px-4 py-3">Category</th>
                          <th className="px-4 py-3">Alert</th>
                          <th className="px-4 py-3">Update Stock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 tabular-nums">
                        {filteredInventory.map((p) => {
                          const draft = stockDrafts[p.id] ?? p.stock;
                          return (
                            <tr key={p.id} className="hover:bg-stone-50">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={p.images[0]}
                                    alt={p.name}
                                    className="w-10 h-10 rounded-lg object-cover bg-stone-100"
                                  />
                                  <span className="font-semibold text-[#191716]">{p.name}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3 capitalize text-stone-600">{p.category}</td>
                              <td className="px-4 py-3">
                                {p.stock <= 0 ? (
                                  <span className="text-xs font-semibold text-[#d92d20] bg-red-50 px-2.5 py-0.5 rounded-full">
                                    Out of Stock
                                  </span>
                                ) : p.stock <= 10 ? (
                                  <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full">
                                    Low Stock
                                  </span>
                                ) : (
                                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                                    Healthy
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setStockDrafts((prev) => ({ ...prev, [p.id]: Math.max(0, draft - 1) }))
                                    }
                                    className="w-7 h-7 rounded-lg border border-stone-300 flex items-center justify-center hover:bg-stone-100"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <input
                                    type="number"
                                    min={0}
                                    value={draft}
                                    onChange={(e) =>
                                      setStockDrafts((prev) => ({
                                        ...prev,
                                        [p.id]: Math.max(0, Number(e.target.value) || 0),
                                      }))
                                    }
                                    className="w-16 h-7 text-center rounded-lg border border-stone-300 text-xs font-semibold"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setStockDrafts((prev) => ({ ...prev, [p.id]: draft + 1 }))
                                    }
                                    className="w-7 h-7 rounded-lg border border-stone-300 flex items-center justify-center hover:bg-stone-100"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={draft === p.stock}
                                    onClick={() => handleSaveStock(p.id, draft)}
                                    className="h-7 px-3 rounded-lg bg-[#191716] disabled:opacity-35 text-white text-xs font-semibold ml-1"
                                  >
                                    Save
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* CUSTOMERS */}
              {tab === 'customers' && (
                <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto">
                  <table className="w-full min-w-[700px] text-sm text-left">
                    <thead className="bg-[#f8f5f1] text-xs font-semibold text-stone-600">
                      <tr>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Role / Status</th>
                        <th className="px-4 py-3 text-right">Orders</th>
                        <th className="px-4 py-3 text-right">Total Spent</th>
                        <th className="px-4 py-3">Joined</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 tabular-nums">
                      {filteredCustomers.map((c) => (
                        <tr key={c.id} className="hover:bg-stone-50">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#191716]">{c.name}</p>
                            <p className="text-xs text-stone-500">{c.email}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                                c.role === 'admin'
                                  ? 'bg-[#191716] text-white'
                                  : c.isBlocked
                                  ? 'bg-red-50 text-[#d92d20]'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {c.role === 'admin' ? 'Admin' : c.isBlocked ? 'Blocked' : 'Active'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-medium">{c.orderCount}</td>
                          <td className="px-4 py-3 text-right font-semibold text-[#191716]">
                            {formatINR(c.totalSpent)}
                          </td>
                          <td className="px-4 py-3 text-stone-500 text-xs">
                            {new Date(c.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleInspectCustomer(c)}
                                className="p-1.5 rounded-lg text-stone-500 hover:text-[#191716] hover:bg-stone-100"
                                title="View profile & orders"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {c.role !== 'admin' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleBlockCustomer(c)}
                                    title={c.isBlocked ? 'Activate account' : 'Block account'}
                                    className={`p-1.5 rounded-lg ${
                                      c.isBlocked
                                        ? 'text-emerald-600 hover:bg-emerald-50'
                                        : 'text-amber-600 hover:bg-amber-50'
                                    }`}
                                  >
                                    {c.isBlocked ? (
                                      <ShieldCheck className="w-4 h-4" />
                                    ) : (
                                      <ShieldBan className="w-4 h-4" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(c.id)}
                                    aria-label={`Remove user ${c.email}`}
                                    className="p-1.5 rounded-lg text-stone-400 hover:text-[#d92d20] hover:bg-red-50"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* COUPONS */}
              {tab === 'coupons' && (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
                  <form
                    onSubmit={handleCreateCoupon}
                    className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3"
                  >
                    <h2 className="font-display text-lg font-bold text-[#191716] flex items-center gap-2">
                      <Tag className="w-4 h-4 text-[#b98a4b]" />
                      Create Coupon
                    </h2>
                    <input
                      required
                      placeholder="CODE (e.g. FESTIVE15)"
                      value={cCode}
                      onChange={(e) => setCCode(e.target.value.toUpperCase())}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm font-mono uppercase"
                    />
                    <input
                      placeholder="Description"
                      value={cDesc}
                      onChange={(e) => setCDesc(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border border-stone-300 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <select
                        value={cType}
                        onChange={(e) => setCType(e.target.value as 'percentage' | 'fixed')}
                        className="h-10 px-2.5 rounded-xl border border-stone-300 text-sm bg-white"
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="fixed">Fixed (₹)</option>
                      </select>
                      <input
                        required
                        type="number"
                        min={1}
                        placeholder="Value"
                        value={cValue}
                        onChange={(e) => setCValue(e.target.value)}
                        className="h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="number"
                        min={0}
                        placeholder="Min order ₹"
                        value={cMinOrder}
                        onChange={(e) => setCMinOrder(e.target.value)}
                        className="h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                      />
                      <input
                        type="number"
                        min={1}
                        placeholder="Max discount ₹"
                        value={cMaxDiscount}
                        onChange={(e) => setCMaxDiscount(e.target.value)}
                        className="h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="number"
                        min={1}
                        placeholder="Usage limit"
                        value={cUsageLimit}
                        onChange={(e) => setCUsageLimit(e.target.value)}
                        className="h-10 px-3 rounded-xl border border-stone-300 text-sm tabular-nums"
                      />
                      <input
                        type="date"
                        value={cExpiresAt}
                        onChange={(e) => setCExpiresAt(e.target.value)}
                        className="h-10 px-3 rounded-xl border border-stone-300 text-xs"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-10 rounded-full bg-[#191716] text-white text-sm font-semibold"
                    >
                      Save Coupon
                    </button>
                  </form>

                  <div className="xl:col-span-2 bg-white border border-stone-200 rounded-2xl overflow-x-auto">
                    <table className="w-full min-w-[600px] text-sm text-left">
                      <thead className="bg-[#f8f5f1] text-xs font-semibold text-stone-600">
                        <tr>
                          <th className="px-4 py-3">Code</th>
                          <th className="px-4 py-3">Discount</th>
                          <th className="px-4 py-3">Min Order</th>
                          <th className="px-4 py-3">Used</th>
                          <th className="px-4 py-3">Expiry</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 tabular-nums">
                        {coupons.map((c) => (
                          <tr key={c.id} className="hover:bg-stone-50">
                            <td className="px-4 py-3 font-mono font-bold text-[#191716]">{c.code}</td>
                            <td className="px-4 py-3 text-stone-700">
                              {c.discountType === 'percentage'
                                ? `${c.discountValue}%${c.maxDiscount ? ` (max ₹${c.maxDiscount})` : ''}`
                                : formatINR(c.discountValue)}
                            </td>
                            <td className="px-4 py-3 text-stone-600">{formatINR(c.minOrderAmount)}</td>
                            <td className="px-4 py-3 text-stone-600">
                              {c.usedCount}
                              {c.usageLimit ? ` / ${c.usageLimit}` : ''}
                            </td>
                            <td className="px-4 py-3 text-xs text-stone-500">
                              {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : 'No expiry'}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleToggleCoupon(c)}
                                  className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                                    c.active
                                      ? 'bg-emerald-50 text-[#1f8a4c]'
                                      : 'bg-stone-100 text-stone-500'
                                  }`}
                                >
                                  {c.active ? 'Active' : 'Paused'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCoupon(c.id)}
                                  aria-label={`Delete coupon ${c.code}`}
                                  className="p-1 text-stone-400 hover:text-[#d92d20]"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ANALYTICS & REPORTS */}
              {tab === 'analytics' && stats && (
                <div className="space-y-6">
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleExport('orders')}
                      className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-[#191716] text-white text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export Orders &amp; Revenue CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport('inventory')}
                      className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-white border border-stone-300 text-[#191716] text-xs font-semibold hover:bg-stone-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export Inventory CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport('customers')}
                      className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-white border border-stone-300 text-[#191716] text-xs font-semibold hover:bg-stone-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export Customers CSV
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white border border-stone-200 rounded-2xl p-5">
                      <p className="text-xs text-stone-500">New Customers (30d)</p>
                      <p className="font-display text-3xl font-bold mt-1 tabular-nums">
                        {stats.newCustomers30d}
                      </p>
                    </div>
                    <div className="bg-white border border-stone-200 rounded-2xl p-5">
                      <p className="text-xs text-stone-500">Units Sold (Total)</p>
                      <p className="font-display text-3xl font-bold mt-1 tabular-nums">
                        {stats.totalSales}
                      </p>
                    </div>
                    <div className="bg-white border border-stone-200 rounded-2xl p-5">
                      <p className="text-xs text-stone-500">Active Coupons</p>
                      <p className="font-display text-3xl font-bold mt-1 tabular-nums">
                        {stats.activeCoupons}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white border border-stone-200 rounded-2xl p-6">
                      <h2 className="font-display text-lg font-bold text-[#191716] mb-3">
                        Daily Sales (7 Days)
                      </h2>
                      <SalesChart points={stats.dailySales} title="Revenue per day" />
                    </div>
                    <div className="bg-white border border-stone-200 rounded-2xl p-6">
                      <h2 className="font-display text-lg font-bold text-[#191716] mb-3">
                        Weekly Sales (4 Weeks)
                      </h2>
                      <SalesChart points={stats.weeklySales} title="Revenue per week" />
                    </div>
                  </div>

                  <div className="bg-white border border-stone-200 rounded-2xl p-6">
                    <h2 className="font-display text-lg font-bold text-[#191716] mb-3">
                      Monthly Revenue (6 Months)
                    </h2>
                    <SalesChart points={stats.monthlyRevenue} title="Revenue per month" />
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ORDER DETAIL DRAWER */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
        >
          <div className="w-full max-w-[460px] bg-white h-[100dvh] flex flex-col shadow-2xl">
            <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-[#191716] tabular-nums">
                  {selectedOrder.orderNumber}
                </h3>
                <p className="text-xs text-stone-500">
                  {new Date(selectedOrder.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Fulfillment Status
                </label>
                <select
                  value={selectedOrder.orderStatus}
                  onChange={(e) => handleOrderStatus(selectedOrder.id, e.target.value as OrderStatus)}
                  className="w-full h-10 px-3 rounded-xl border border-stone-300 font-semibold capitalize bg-white"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-4 rounded-xl bg-[#f8f5f1] space-y-1 text-xs">
                <p className="font-bold text-[#191716]">Shipping Address</p>
                <p>{selectedOrder.shippingAddress.fullName}</p>
                <p>{selectedOrder.shippingAddress.phone}</p>
                <p>{selectedOrder.shippingAddress.street}</p>
                <p>
                  {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.state}{' '}
                  {selectedOrder.shippingAddress.postalCode}
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Ordered Items
                </p>
                {selectedOrder.products.map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="flex items-center gap-3">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-12 h-12 rounded-lg object-cover bg-stone-100 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#191716] truncate text-xs">{item.name}</p>
                      <p className="text-[11px] text-stone-500">
                        {item.selectedSize} · {item.selectedColor} · Qty {item.quantity}
                      </p>
                    </div>
                    <span className="font-semibold text-xs tabular-nums">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-stone-200 space-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between text-stone-600">
                  <span>Subtotal</span>
                  <span>{formatINR(selectedOrder.subtotal)}</span>
                </div>
                {(selectedOrder.discountAmount || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount ({selectedOrder.couponCode})</span>
                    <span>-{formatINR(selectedOrder.discountAmount || 0)}</span>
                  </div>
                )}
                <div className="flex justify-between text-stone-600">
                  <span>Shipping</span>
                  <span>{formatINR(selectedOrder.shippingFee)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#191716] pt-2 border-t border-stone-100">
                  <span>Total</span>
                  <span>{formatINR(selectedOrder.totalAmount)}</span>
                </div>
                <p className="pt-2 text-stone-500 capitalize">
                  Payment: {selectedOrder.paymentMethod} · {selectedOrder.paymentStatus}
                  {selectedOrder.razorpayPaymentId ? ` (${selectedOrder.razorpayPaymentId})` : ''}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER DETAIL DRAWER */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedCustomer(null);
          }}
        >
          <div className="w-full max-w-[440px] bg-white h-[100dvh] flex flex-col shadow-2xl">
            <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-[#191716]">
                  {selectedCustomer.customer.name}
                </h3>
                <p className="text-xs text-stone-500">{selectedCustomer.customer.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="p-4 rounded-xl bg-[#f8f5f1]">
                  <p className="text-[11px] text-stone-500">Orders</p>
                  <p className="font-display text-2xl font-bold">{selectedCustomer.orders.length}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#f8f5f1]">
                  <p className="text-[11px] text-stone-500">Total Spent</p>
                  <p className="font-display text-2xl font-bold">
                    {formatINR(selectedCustomer.customer.totalSpent)}
                  </p>
                </div>
              </div>

              {selectedCustomer.customer.role !== 'admin' && (
                <button
                  type="button"
                  onClick={() => handleToggleBlockCustomer(selectedCustomer.customer)}
                  className={`w-full h-10 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-2 ${
                    selectedCustomer.customer.isBlocked
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                  }`}
                >
                  {selectedCustomer.customer.isBlocked ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Activate Customer Account
                    </>
                  ) : (
                    <>
                      <ShieldBan className="w-4 h-4" />
                      Suspend / Block Account
                    </>
                  )}
                </button>
              )}

              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Order History
                </p>
                {selectedCustomer.orders.length === 0 ? (
                  <p className="text-xs text-stone-500 py-6 text-center">No orders yet.</p>
                ) : (
                  selectedCustomer.orders.map((o) => (
                    <div
                      key={o.id}
                      className="p-3.5 rounded-xl border border-stone-200 flex items-center justify-between gap-2 tabular-nums"
                    >
                      <div>
                        <p className="text-xs font-bold text-[#191716]">{o.orderNumber}</p>
                        <p className="text-[11px] text-stone-500 capitalize">
                          {o.orderStatus.replace(/_/g, ' ')} ·{' '}
                          {new Date(o.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="text-xs font-bold">{formatINR(o.totalAmount)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
