import React, { useEffect, useState } from 'react';
import { LayoutDashboard, LogOut, Package, Shield, User as UserIcon, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';
import type { Order } from '../types';
import { formatINR } from '../types';

type TabKey = 'login' | 'register' | 'forgot' | 'admin-setup' | 'profile' | 'orders';

export function AuthModal() {
  const {
    user,
    authOpen,
    authInitialTab,
    closeAuth,
    syncGuestDataAfterAuth,
    logout,
    showToast,
    updateUserState,
    setActivePage,
    refreshCatalog,
  } = useStore();

  const [tab, setTab] = useState<TabKey>(authInitialTab);
  const [adminSetupRequired, setAdminSetupRequired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [generatedTokenHint, setGeneratedTokenHint] = useState('');

  useEffect(() => {
    if (!authOpen) return;
    api
      .getAdminStatus()
      .then((res) => setAdminSetupRequired(res.data.setupRequired))
      .catch(() => {});

    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
      setAddress(user.address || '');
      setTab(authInitialTab === 'orders' as TabKey ? 'orders' : 'profile');
      api
        .getMyOrders()
        .then((res) => setOrders(res.data))
        .catch(() => {});
    } else {
      setTab(authInitialTab === 'profile' ? 'login' : authInitialTab);
    }
  }, [authOpen, authInitialTab, user]);

  if (!authOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.login(email, password);
      await syncGuestDataAfterAuth(res.data.token, res.data.user);
      showToast(`Welcome back, ${res.data.user.name}!`);
      setPassword('');
      if (res.data.user.role === 'admin') {
        closeAuth();
        setActivePage('admin');
      } else {
        closeAuth();
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.register({ name, email, password, phone, address });
      await syncGuestDataAfterAuth(res.data.token, res.data.user);
      showToast(`Welcome to FashionHub, ${res.data.user.name}!`);
      setPassword('');
      closeAuth();
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.setupInitialAdmin({ name, email, password, phone });
      await syncGuestDataAfterAuth(res.data.token, res.data.user);
      setAdminSetupRequired(false);
      showToast('Admin account claimed and locked successfully!');
      closeAuth();
      setActivePage('admin');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.forgotPassword(email);
      showToast(res.message);
      if (res.data?.resetToken) {
        setResetToken(res.data.resetToken);
        setGeneratedTokenHint(res.data.resetToken);
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.resetPassword(resetToken, newPassword);
      showToast(res.message);
      setTab('login');
      setGeneratedTokenHint('');
      setNewPassword('');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.updateProfile({ name, phone, address });
      updateUserState(res.data.user);
      showToast('Profile saved.');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      await api.cancelOrder(orderId);
      const res = await api.getMyOrders();
      setOrders(res.data);
      await refreshCatalog();
      showToast('Order cancelled and stock restored.', 'info');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuth();
      }}
    >
      <div className="bg-white rounded-[20px] max-w-[520px] w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#191716]">
            {user ? `Hello, ${user.name.split(' ')[0]}` : 'FashionHub Account'}
          </h2>
          <button
            type="button"
            onClick={closeAuth}
            aria-label="Close account modal"
            className="w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {user ? (
            <>
              <div className="flex items-center gap-2 p-1 bg-stone-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors ${
                    tab === 'profile' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('orders');
                    api
                      .getMyOrders()
                      .then((res) => setOrders(res.data))
                      .catch(() => {});
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors ${
                    tab === 'orders' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  Orders ({orders.length})
                </button>
                {user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      closeAuth();
                      setActivePage('admin');
                    }}
                    className="flex-1 py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 bg-[#191716] text-white"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    Admin
                  </button>
                )}
              </div>

              {tab === 'profile' ? (
                <form onSubmit={handleProfileUpdate} className="space-y-3.5">
                  <div className="text-xs text-stone-500">
                    {user.email} · Role: <span className="capitalize font-medium text-[#191716]">{user.role}</span>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Full Name</label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Phone</label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Default Address</label>
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="h-10 px-6 rounded-full bg-[#191716] text-white text-sm font-semibold"
                    >
                      {loading ? 'Saving...' : 'Save Changes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        closeAuth();
                      }}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#d92d20] hover:underline"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-3">
                  {orders.length === 0 ? (
                    <p className="text-sm text-stone-500 py-8 text-center">
                      You have not placed any orders yet.
                    </p>
                  ) : (
                    orders.map((order) => (
                      <div key={order.id} className="p-4 rounded-xl border border-stone-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-[#191716] tabular-nums">
                            {order.orderNumber}
                          </span>
                          <span className="text-xs font-semibold capitalize text-[#b98a4b]">
                            {order.orderStatus} · {order.paymentStatus}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500 tabular-nums">
                          {order.products.length} item(s) · Total {formatINR(order.totalAmount)} ·{' '}
                          {new Date(order.createdAt).toLocaleDateString()}
                        </p>
                        {order.orderStatus !== 'shipped' &&
                          order.orderStatus !== 'delivered' &&
                          order.orderStatus !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleCancelOrder(order.id)}
                              className="text-xs font-medium text-[#d92d20] hover:underline"
                            >
                              Cancel Order
                            </button>
                          )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTab('login')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    tab === 'login' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setTab('register')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    tab === 'register' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  Create Account
                </button>
                {adminSetupRequired && (
                  <button
                    type="button"
                    onClick={() => setTab('admin-setup')}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 transition-colors ${
                      tab === 'admin-setup' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Claim Admin
                  </button>
                )}
              </div>

              {tab === 'login' && (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setTab('forgot')}
                      className="text-xs text-[#9c7138] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-full bg-[#191716] hover:bg-[#2f2a27] disabled:opacity-60 text-white text-sm font-semibold"
                  >
                    {loading ? 'Signing In...' : 'Sign In'}
                  </button>
                </form>
              )}

              {tab === 'register' && (
                <form onSubmit={handleRegister} className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Full Name</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">
                      Password (8+ characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">
                      Phone (optional)
                    </label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-full bg-[#191716] hover:bg-[#2f2a27] disabled:opacity-60 text-white text-sm font-semibold mt-1"
                  >
                    {loading ? 'Creating Account...' : 'Create Account'}
                  </button>
                </form>
              )}

              {tab === 'admin-setup' && (
                <form onSubmit={handleAdminSetup} className="space-y-3">
                  <p className="text-xs text-stone-600 leading-relaxed bg-[#f8f4ef] rounded-lg p-3">
                    One-time store setup: claim the initial administrator account. Once submitted,
                    this setup route locks permanently.
                  </p>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Admin Name</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Store Owner"
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Admin Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">
                      Admin Password (8+ characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-full bg-[#b98a4b] hover:bg-[#9c7138] disabled:opacity-60 text-white text-sm font-semibold"
                  >
                    {loading ? 'Setting Up...' : 'Claim Admin Account'}
                  </button>
                </form>
              )}

              {tab === 'forgot' && (
                <div className="space-y-4">
                  <form onSubmit={handleForgot} className="space-y-3">
                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">
                        Account Email
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-10 rounded-full bg-[#191716] text-white text-sm font-semibold"
                    >
                      Generate Reset Token
                    </button>
                  </form>

                  {generatedTokenHint && (
                    <form onSubmit={handleReset} className="space-y-3 pt-3 border-t border-stone-200">
                      <p className="text-xs text-stone-600">
                        Enter your reset token and choose a new password.
                      </p>
                      <input
                        required
                        value={resetToken}
                        onChange={(e) => setResetToken(e.target.value)}
                        placeholder="Reset token"
                        className="w-full h-10 px-3 rounded-lg border border-stone-300 text-xs font-mono"
                      />
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password (8+ characters)"
                        className="w-full h-10 px-3 rounded-lg border border-stone-300 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full h-10 rounded-full bg-[#b98a4b] text-white text-sm font-semibold"
                      >
                        Reset Password
                      </button>
                    </form>
                  )}

                  <button
                    type="button"
                    onClick={() => setTab('login')}
                    className="text-xs text-stone-500 hover:underline"
                  >
                    Back to Sign In
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
