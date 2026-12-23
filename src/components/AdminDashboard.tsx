import React, { useCallback, useEffect, useState } from 'react';
import {
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';
import type { AdminDashboardStats, Order, OrderStatus, Product, User } from '../types';
import { formatINR } from '../types';

type AdminTab = 'overview' | 'products' | 'orders' | 'users';
const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

export function AdminDashboard() {
  const { user, openAuth, showToast, refreshCatalog, setActivePage } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);

  // Create product form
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

  const loadAll = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    try {
      const [dashRes, prodRes, ordRes, usrRes] = await Promise.all([
        api.getAdminDashboard(),
        api.getAdminProducts(),
        api.getAdminOrders(),
        api.getAdminUsers(),
      ]);
      setStats(dashRes.data);
      setProducts(prodRes.data);
      setOrders(ordRes.data);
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
          manage products, orders, and customers.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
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

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const fd = new FormData();
      fd.append('name', pName);
      fd.append('description', pDesc);
      fd.append('price', pPrice);
      if (pDiscount) fd.append('discountPrice', pDiscount);
      fd.append('category', pCategory);
      fd.append('brand', pBrand);
      fd.append('stock', pStock);
      fd.append('sizes', pSizes);
      fd.append('colors', pColors);
      fd.append('trending', 'false');
      if (pFile) fd.append('images', pFile);

      await api.createProduct(fd);
      setPName('');
      setPDesc('');
      setPPrice('');
      setPDiscount('');
      setPStock('25');
      setPFile(null);
      await Promise.all([loadAll(), refreshCatalog()]);
      showToast('Product published to catalog.');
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

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await api.updateAdminOrderStatus(orderId, status);
      await Promise.all([loadAll(), refreshCatalog()]);
      showToast(`Order status updated to ${status}.`);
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

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-1 w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-stone-200">
        <div>
          <p className="text-xs font-medium text-stone-500">FashionHub Store Operations</p>
          <h1 className="font-display text-[32px] font-bold text-[#191716] mt-0.5">
            Admin Dashboard
          </h1>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#f5f2ee] rounded-xl overflow-x-auto">
          {(
            [
              ['overview', 'Overview'],
              ['products', `Products (${products.length})`],
              ['orders', `Orders (${orders.length})`],
              ['users', `Users (${users.length})`],
            ] as Array<[AdminTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === key ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600 hover:text-[#191716]'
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
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Revenue', value: formatINR(stats.totalRevenue), icon: ShoppingBag },
                  { label: 'Units Sold', value: String(stats.totalSales), icon: Package },
                  { label: 'Total Orders', value: String(stats.totalOrders), icon: ShoppingBag },
                  { label: 'Catalog Products', value: String(stats.totalProducts), icon: Package },
                  { label: 'Registered Users', value: String(stats.totalUsers), icon: Users },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-[#f9f6f2] border border-[#ebe2d6] rounded-[14px] p-5"
                  >
                    <p className="text-xs font-medium text-stone-500">{kpi.label}</p>
                    <p className="mt-2 font-display text-[26px] font-bold text-[#191716] tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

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
                              {order.orderStatus}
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
                onSubmit={handleCreateProduct}
                className="bg-[#f9f6f2] border border-[#ebe2d6] rounded-[16px] p-5 space-y-3"
              >
                <h2 className="font-display text-lg font-bold text-[#191716] flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#b98a4b]" />
                  Add New Product
                </h2>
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
                    <option value="men">Men</option>
                    <option value="women">Women</option>
                    <option value="kids">Kids</option>
                    <option value="shoes">Shoes</option>
                    <option value="bags">Bags</option>
                    <option value="watches">Watches</option>
                    <option value="accessories">Accessories</option>
                    <option value="hats">Hats</option>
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
                  <span className="truncate">{pFile ? pFile.name : 'Upload product image (JPG/PNG/WebP)'}</span>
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
                  {savingProduct ? 'Publishing...' : 'Publish Product'}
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
                      <th className="px-4 py-3 text-right">Action</th>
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
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id, p.name)}
                            aria-label={`Delete ${p.name}`}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-[#d92d20] hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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
                                {s}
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
