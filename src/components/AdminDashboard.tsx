import React, { useCallback, useEffect, useState } from 'react';
import {
  Pencil,
  Plus,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';
import type {
  AdminDashboardStats,
  Category,
  Coupon,
  Order,
  OrderStatus,
  Product,
  User,
} from '../types';
import { formatINR } from '../types';

type AdminTab = 'overview' | 'products' | 'categories' | 'orders' | 'coupons' | 'users';
const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export function AdminDashboard() {
  const { user, openAuth, showToast, refreshCatalog, setActivePage } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);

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
  const [pFile, setPFile] = useState<File | null>(null);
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

  const loadAll = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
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
      setUsers(usrRes.data);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [user, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!user || user.role !== 'admin') {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center space-y-4 flex-1">
        <h1 className="font-display text-3xl font-bold text-[#191716]">Admin Access Required</h1>
        <p className="text-sm text-stone-600">
          Sign in with an administrator account or complete the one-time initial admin claim to
          manage products, orders, coupons, and customers.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
          <button
            type="button"
            onClick={() => openAuth('admin-setup')}
            className="px-6 py-2.5 rounded-full bg-[#191716] text-white text-sm font-semibold"
          >
            Open Admin Sign-In / Setup
          </button>
          <button
            type="button"
            onClick={() => setActivePage('home')}
            className="px-5 py-2.5 rounded-full border border-stone-300 text-sm font-medium text-stone-700"
          >
            Back to Storefront
          </button>
        </div>
      </main>
    );
  }

  const resetProductForm = () => {
    setEditingProductId(null);
    setPName('');
    setPDesc('');
    setPPrice('');
    setPDiscount('');
    setPCategory('men');
    setPBrand('FashionHub Studio');
    setPStock('25');
    setPSizes('S, M, L, XL');
    setPColors('Black, Ivory');
    setPFile(null);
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
    setPFile(null);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const fd = new FormData();
      fd.append('name', pName);
      fd.append('description', pDesc);
      fd.append('price', pPrice);
      fd.append('discountPrice', pDiscount);
      fd.append('category', pCategory);
      fd.append('brand', pBrand);
      fd.append('stock', pStock);
      fd.append('sizes', pSizes);
      fd.append('colors', pColors);
      if (pFile) fd.append('images', pFile);

      if (editingProductId) {
        await api.updateProduct(editingProductId, fd);
        showToast('Product updated.');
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
      await api.createCategory({ name: catName, description: catDesc });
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

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.adminCreateCoupon({
        code: cCode.trim().toUpperCase(),
        description: cDesc,
        discountType: cType,
        discountValue: Number(cValue),
        minOrderAmount: Number(cMinOrder) || 0,
        maxDiscount: cMaxDiscount ? Number(cMaxDiscount) : null,
      });
      setCCode('');
      setCDesc('');
      setCValue('');
      setCMaxDiscount('');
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
      showToast(`Coupon ${coupon.code} ${coupon.active ? 'disabled' : 'activated'}.`, 'info');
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

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await api.updateAdminOrderStatus(orderId, status);
      await Promise.all([loadAll(), refreshCatalog()]);
      showToast(`Order status updated to ${status.replace(/_/g, ' ')}.`);
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      await api.deleteAdminUser(userId);
      await loadAll();
      showToast('User removed.', 'info');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  const maxMonthlyRev = Math.max(
    1,
    ...(stats?.monthlyRevenue?.map((m) => m.revenue) || [1])
  );

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <p className="text-xs font-medium text-stone-500">FashionHub Store Operations</p>
          <h1 className="font-display text-[32px] font-bold text-[#191716] mt-0.5">
            Admin Dashboard
          </h1>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#f5f2ee] rounded-xl overflow-x-auto no-scrollbar">
          {(
            [
              ['overview', 'Overview'],
              ['products', `Products (${products.length})`],
              ['categories', `Categories (${categories.length})`],
              ['orders', `Orders (${orders.length})`],
              ['coupons', `Coupons (${coupons.length})`],
              ['users', `Customers (${users.length})`],
            ] as Array<[AdminTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === key
                  ? 'bg-white text-[#191716] shadow-sm'
                  : 'text-stone-600 hover:text-[#191716]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading && !stats ? (
        <div className="py-12 text-center text-sm text-stone-500">Loading store metrics...</div>
      ) : (
        <>
          {tab === 'overview' && stats && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                {[
                  { label: 'Total Revenue', value: formatINR(stats.totalRevenue) },
                  { label: 'Total Orders', value: String(stats.totalOrders) },
                  { label: 'Pending Orders', value: String(stats.pendingOrders) },
                  { label: 'Delivered Orders', value: String(stats.deliveredOrders) },
                  { label: 'Catalog Products', value: String(stats.totalProducts) },
                  { label: 'Customers', value: String(stats.totalUsers) },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-[#f9f6f2] border border-[#ebe2d6] rounded-[14px] p-4"
                  >
                    <p className="text-[11.5px] font-medium text-stone-500">{kpi.label}</p>
                    <p className="mt-1.5 font-display text-[22px] sm:text-[24px] font-bold text-[#191716] tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Monthly Revenue Bar Chart */}
              {stats.monthlyRevenue && stats.monthlyRevenue.length > 0 && (
                <div className="border border-stone-200 rounded-[16px] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-[#191716]">
                      Monthly Revenue (Last 6 Months)
                    </h2>
                    <span className="text-xs text-stone-500 tabular-nums">
                      {stats.activeCoupons} active coupon(s) · {stats.lowStockCount} low stock
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-3 items-end h-[180px] pt-4">
                    {stats.monthlyRevenue.map((bucket) => {
                      const heightPct = Math.max(4, Math.round((bucket.revenue / maxMonthlyRev) * 100));
                      return (
                        <div key={bucket.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                          <span className="text-[10px] text-stone-500 tabular-nums">
                            {bucket.revenue > 0 ? formatINR(bucket.revenue) : '₹0'}
                          </span>
                          <div className="w-full max-w-[54px] bg-[#f3ece2] rounded-t-lg overflow-hidden h-[120px] flex items-end">
                            <div
                              className="w-full bg-[#b98a4b] rounded-t-lg transition-all duration-300"
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-[#191716]">
                            {bucket.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h2 className="font-display text-xl font-bold text-[#191716]">Recent Orders</h2>
                {stats.recentOrders.length === 0 ? (
                  <p className="text-sm text-stone-500 py-8 border border-stone-200 rounded-xl text-center">
                    No customer orders placed yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-stone-200 rounded-[14px]">
                    <table className="w-full min-w-[560px] text-sm text-left">
                      <thead className="bg-[#f8f5f1] text-xs font-semibold text-stone-600">
                        <tr>
                          <th className="px-4 py-3">Order</th>
                          <th className="px-4 py-3">Customer</th>
                          <th className="px-4 py-3">Payment</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 tabular-nums">
                        {stats.recentOrders.map((order) => (
                          <tr key={order.id}>
                            <td className="px-4 py-3 font-semibold text-[#191716]">
                              {order.orderNumber}
                            </td>
                            <td className="px-4 py-3 text-stone-600">
                              {order.shippingAddress.fullName}
                            </td>
                            <td className="px-4 py-3 capitalize text-stone-600">
                              {order.paymentMethod} · {order.paymentStatus}
                            </td>
                            <td className="px-4 py-3 capitalize font-medium text-[#b98a4b]">
                              {order.orderStatus.replace(/_/g, ' ')}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-[#191716]">
                              {formatINR(order.totalAmount)}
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

          {tab === 'products' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <form
                onSubmit={handleSaveProduct}
                className="bg-[#f9f6f2] border border-[#ebe2d6] rounded-[16px] p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-[#191716] flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[#b98a4b]" />
                    {editingProductId ? 'Edit Product' : 'Add New Product'}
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
                  className="w-full h-9 px-3 rounded-lg border border-stone-300 bg-white text-sm"
                />
                <textarea
                  required
                  rows={2}
                  minLength={10}
                  placeholder="Description (10+ characters)"
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white text-sm"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    required
                    type="number"
                    min={1}
                    placeholder="Price (₹)"
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-stone-300 bg-white text-sm tabular-nums"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Discount ₹"
                    value={pDiscount}
                    onChange={(e) => setPDiscount(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-stone-300 bg-white text-sm tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg border border-stone-300 bg-white text-sm"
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
                    placeholder="Stock"
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-stone-300 bg-white text-sm tabular-nums"
                  />
                </div>
                <input
                  placeholder="Brand"
                  value={pBrand}
                  onChange={(e) => setPBrand(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-stone-300 bg-white text-sm"
                />
                <input
                  placeholder="Sizes (comma separated)"
                  value={pSizes}
                  onChange={(e) => setPSizes(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-stone-300 bg-white text-sm"
                />
                <input
                  placeholder="Colors (comma separated)"
                  value={pColors}
                  onChange={(e) => setPColors(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-stone-300 bg-white text-sm"
                />
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-stone-400 bg-white text-xs text-stone-600 cursor-pointer hover:border-[#b98a4b]">
                  <Upload className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {pFile ? pFile.name : 'Upload product image (JPG/PNG/WebP)'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setPFile(e.target.files?.[0] || null)}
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

              <div className="lg:col-span-2 overflow-x-auto border border-stone-200 rounded-[14px]">
                <table className="w-full min-w-[560px] text-sm text-left">
                  <thead className="bg-[#f8f5f1] text-xs font-semibold text-stone-600">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Price</th>
                      <th className="px-4 py-3 text-right">Stock</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 tabular-nums">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.images[0]}
                              alt={p.name}
                              className="w-10 h-10 rounded-lg object-cover bg-stone-100 shrink-0"
                            />
                            <span className="font-semibold text-[#191716] truncate max-w-[200px]">
                              {p.name}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 capitalize text-stone-600">{p.category}</td>
                        <td className="px-4 py-3 text-right font-semibold text-[#191716]">
                          {formatINR(p.discountPrice ?? p.price)}
                        </td>
                        <td className="px-4 py-3 text-right text-stone-600">{p.stock}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditProduct(p)}
                              aria-label={`Edit ${p.name}`}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-[#191716] hover:bg-stone-100 transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p.id, p.name)}
                              aria-label={`Delete ${p.name}`}
                              className="p-1.5 rounded-lg text-stone-400 hover:text-[#d92d20] hover:bg-red-50 transition-colors"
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

          {tab === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <form
                onSubmit={handleCreateCategory}
                className="bg-[#f9f6f2] border border-[#ebe2d6] rounded-[16px] p-5 space-y-3"
              >
                <h2 className="font-display text-lg font-bold text-[#191716]">Add Category</h2>
                <input
                  required
                  placeholder="Category name (e.g. Ethnic)"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm"
                />
                <input
                  placeholder="Short description"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm"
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
                    className="p-4 rounded-xl border border-stone-200 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-[#191716]">{cat.name}</p>
                      <p className="text-xs text-stone-500">/{cat.slug}</p>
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

          {tab === 'coupons' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <form
                onSubmit={handleCreateCoupon}
                className="bg-[#f9f6f2] border border-[#ebe2d6] rounded-[16px] p-5 space-y-3"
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
                  className="w-full h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm font-mono uppercase"
                />
                <input
                  placeholder="Description"
                  value={cDesc}
                  onChange={(e) => setCDesc(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={cType}
                    onChange={(e) => setCType(e.target.value as 'percentage' | 'fixed')}
                    className="h-10 px-2.5 rounded-lg border border-stone-300 bg-white text-sm"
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
                    className="h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="number"
                    min={0}
                    placeholder="Min order ₹"
                    value={cMinOrder}
                    onChange={(e) => setCMinOrder(e.target.value)}
                    className="h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm tabular-nums"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Max discount ₹"
                    value={cMaxDiscount}
                    onChange={(e) => setCMaxDiscount(e.target.value)}
                    className="h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full h-10 rounded-full bg-[#191716] text-white text-sm font-semibold"
                >
                  Save Coupon
                </button>
              </form>

              <div className="lg:col-span-2 overflow-x-auto border border-stone-200 rounded-[14px]">
                <table className="w-full min-w-[560px] text-sm text-left">
                  <thead className="bg-[#f8f5f1] text-xs font-semibold text-stone-600">
                    <tr>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Discount</th>
                      <th className="px-4 py-3">Min Order</th>
                      <th className="px-4 py-3">Used</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 tabular-nums">
                    {coupons.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-mono font-bold text-[#191716]">{c.code}</td>
                        <td className="px-4 py-3 text-stone-700">
                          {c.discountType === 'percentage'
                            ? `${c.discountValue}%${c.maxDiscount ? ` (max ₹${c.maxDiscount})` : ''}`
                            : formatINR(c.discountValue)}
                        </td>
                        <td className="px-4 py-3 text-stone-600">{formatINR(c.minOrderAmount)}</td>
                        <td className="px-4 py-3 text-stone-600">{c.usedCount}</td>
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

          {tab === 'orders' && (
            <div className="overflow-x-auto border border-stone-200 rounded-[14px]">
              {orders.length === 0 ? (
                <p className="py-12 text-center text-sm text-stone-500">No orders yet.</p>
              ) : (
                <table className="w-full min-w-[560px] text-sm text-left">
                  <thead className="bg-[#f8f5f1] text-xs font-semibold text-stone-600">
                    <tr>
                      <th className="px-4 py-3">Order</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Payment</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3">Fulfillment Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 tabular-nums">
                    {orders.map((order) => (
                      <tr key={order.id}>
                        <td className="px-4 py-3 font-semibold text-[#191716]">
                          {order.orderNumber}
                        </td>
                        <td className="px-4 py-3 text-stone-600">
                          {order.shippingAddress.fullName}, {order.shippingAddress.city}
                        </td>
                        <td className="px-4 py-3 capitalize text-stone-600">
                          {order.paymentMethod} · {order.paymentStatus}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-[#191716]">
                          {formatINR(order.totalAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Status for order ${order.orderNumber}`}
                            value={order.orderStatus}
                            onChange={(e) => handleOrderStatus(order.id, e.target.value as OrderStatus)}
                            className="h-8 px-2 rounded-lg border border-stone-300 bg-white text-xs font-medium capitalize"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s.replace(/_/g, ' ')}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'users' && (
            <div className="overflow-x-auto border border-stone-200 rounded-[14px]">
              <table className="w-full min-w-[560px] text-sm text-left">
                <thead className="bg-[#f8f5f1] text-xs font-semibold text-stone-600">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Joined</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3 font-semibold text-[#191716]">{u.name}</td>
                      <td className="px-4 py-3 text-stone-600">{u.email}</td>
                      <td className="px-4 py-3 capitalize text-stone-700">{u.role}</td>
                      <td className="px-4 py-3 text-stone-500 tabular-nums">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {u.id !== user.id && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u.id)}
                            aria-label={`Remove user ${u.email}`}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-[#d92d20] hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </main>
  );
}
