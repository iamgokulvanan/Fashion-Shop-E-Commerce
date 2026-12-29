import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Package,
  Plus,
  Shield,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';
import type { Order, OrderStatus, SavedAddress } from '../types';
import { formatINR } from '../types';

type TabKey = 'login' | 'register' | 'forgot' | 'admin-setup' | 'profile' | 'addresses' | 'orders';

const TRACKING_STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: 'pending', label: 'Pending' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'out_for_delivery', label: 'Out' },
  { key: 'delivered', label: 'Delivered' },
];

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
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Auth / profile form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [generatedTokenHint, setGeneratedTokenHint] = useState('');
  const [forgotSubmitted, setForgotSubmitted] = useState(false);

  // Change password fields
  const [currentPwd, setCurrentPwd] = useState('');
  const [nextPwd, setNextPwd] = useState('');

  // New saved address fields
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPin, setAddrPin] = useState('');

  const loadAccountData = () => {
    api
      .getMyOrders()
      .then((res) => setOrders(res.data || []))
      .catch(() => {});
    api
      .getAddresses()
      .then((res) => setAddresses(res.data || []))
      .catch(() => {});
  };

  useEffect(() => {
    if (!authOpen) return;
    setFormError('');
    setShowPassword(false);
    setForgotSubmitted(false);
    api
      .getAdminStatus()
      .then((res) => setAdminSetupRequired(res.data.setupRequired))
      .catch(() => {});

    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
      setAddress(user.address || '');
      setAddrName(user.name);
      setAddrPhone(user.phone || '');
      setTab(authInitialTab === ('orders' as TabKey) ? 'orders' : 'profile');
      loadAccountData();
    } else {
      try {
        const lastEmail = window.localStorage.getItem('fashionhub_last_email');
        if (lastEmail && !email) setEmail(lastEmail);
      } catch {
        // Ignore storage restrictions
      }
      setTab(authInitialTab === 'profile' ? 'login' : authInitialTab);
    }
  }, [authOpen, authInitialTab, user]);

  if (!authOpen) return null;

  const switchTab = (next: TabKey) => {
    setFormError('');
    setShowPassword(false);
    setTab(next);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!email.trim() || !password) {
      setFormError('Please enter both your email and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.login(email.trim(), password);
      try {
        window.localStorage.setItem('fashionhub_last_email', res.data.user.email);
      } catch {
        // Ignore
      }
      await syncGuestDataAfterAuth(res.data.token, res.data.user);
      showToast(`Welcome back, ${res.data.user.name}!`);
      setPassword('');
      closeAuth();
      if (res.data.user.role === 'admin') {
        setActivePage('admin');
      }
    } catch (err) {
      const msg = (err as Error).message || 'Could not sign in.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (name.trim().length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.register({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        address: address.trim(),
      });
      try {
        window.localStorage.setItem('fashionhub_last_email', res.data.user.email);
      } catch {
        // Ignore
      }
      await syncGuestDataAfterAuth(res.data.token, res.data.user);
      showToast(`Welcome to FashionHub, ${res.data.user.name}!`);
      setPassword('');
      setConfirmPassword('');
      closeAuth();
    } catch (err) {
      const msg = (err as Error).message || 'Could not create account.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (password.length < 8) {
      setFormError('Admin password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.setupInitialAdmin({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
      });
      await syncGuestDataAfterAuth(res.data.token, res.data.user);
      setAdminSetupRequired(false);
      showToast('Admin account claimed and locked successfully!');
      setPassword('');
      closeAuth();
      setActivePage('admin');
    } catch (err) {
      const msg = (err as Error).message || 'Could not claim admin account.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setLoading(true);
    try {
      const res = await api.forgotPassword(email.trim());
      setForgotSubmitted(true);
      showToast(res.message);
      if (res.data?.resetToken) {
        setResetToken(res.data.resetToken);
        setGeneratedTokenHint(res.data.resetToken);
      }
    } catch (err) {
      const msg = (err as Error).message || 'Could not process reset request.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (newPassword.length < 8) {
      setFormError('New password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.resetPassword(resetToken.trim(), newPassword);
      showToast(res.message);
      switchTab('login');
      setGeneratedTokenHint('');
      setNewPassword('');
    } catch (err) {
      const msg = (err as Error).message || 'Could not reset password.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setLoading(true);
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
      });
      updateUserState(res.data.user);
      showToast('Profile saved.');
    } catch (err) {
      const msg = (err as Error).message || 'Could not save profile.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (nextPwd.length < 8) {
      setFormError('New password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      await api.changePassword(currentPwd, nextPwd);
      setCurrentPwd('');
      setNextPwd('');
      showToast('Password updated successfully.');
    } catch (err) {
      const msg = (err as Error).message || 'Could not change password.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setLoading(true);
    try {
      await api.createAddress({
        label: addrLabel.trim() || 'Home',
        fullName: addrName.trim(),
        phone: addrPhone.trim(),
        street: addrStreet.trim(),
        city: addrCity.trim(),
        state: addrState.trim(),
        postalCode: addrPin.trim(),
        country: 'India',
        isDefault: addresses.length === 0,
      });
      setAddrStreet('');
      setAddrCity('');
      setAddrState('');
      setAddrPin('');
      loadAccountData();
      showToast('Address saved.');
    } catch (err) {
      const msg = (err as Error).message || 'Could not save address.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      await api.deleteAddress(id);
      loadAccountData();
      showToast('Address removed.', 'info');
    } catch (err) {
      showToast((err as Error).message, 'error');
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

  const inputClass =
    'w-full h-11 px-3.5 rounded-xl border border-stone-300 text-base sm:text-sm text-[#191716] bg-white focus:outline-none focus:ring-2 focus:ring-[#b98a4b] focus:border-[#b98a4b] transition-shadow';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuth();
      }}
    >
      <div className="bg-white rounded-t-[24px] sm:rounded-[20px] max-w-[520px] w-full max-h-[92dvh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white px-5 sm:px-6 py-4 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#191716]">
              {user ? `Hello, ${user.name.split(' ')[0]}` : 'FashionHub Account'}
            </h2>
            {!user && (
              <p className="text-xs text-stone-500 mt-0.5">
                {tab === 'login'
                  ? 'Sign in to access your bag, wishlist & orders.'
                  : tab === 'register'
                  ? 'Join FashionHub for faster checkout & order tracking.'
                  : tab === 'admin-setup'
                  ? 'One-time store administrator setup.'
                  : 'Recover access to your account.'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={closeAuth}
            aria-label="Close account modal"
            className="w-10 h-10 rounded-full hover:bg-stone-100 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-[13px] text-[#b42318]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {user ? (
            <>
              <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => switchTab('profile')}
                  className={`flex-1 min-w-[76px] py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 transition-colors ${
                    tab === 'profile' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    switchTab('addresses');
                    loadAccountData();
                  }}
                  className={`flex-1 min-w-[88px] py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 transition-colors ${
                    tab === 'addresses' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Addresses
                </button>
                <button
                  type="button"
                  onClick={() => {
                    switchTab('orders');
                    loadAccountData();
                  }}
                  className={`flex-1 min-w-[84px] py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 transition-colors ${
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
                    className="flex-1 min-w-[72px] py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 bg-[#191716] text-white"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    Admin
                  </button>
                )}
              </div>

              {tab === 'profile' && (
                <div className="space-y-6">
                  <form onSubmit={handleProfileUpdate} className="space-y-3.5">
                    <div className="text-xs text-stone-500 bg-[#f8f4ef] px-3.5 py-2.5 rounded-xl">
                      <span className="font-medium text-[#191716]">{user.email}</span> · Role:{' '}
                      <span className="capitalize font-medium text-[#9c7138]">{user.role}</span>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">
                        Full Name
                      </label>
                      <input
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">Phone</label>
                      <input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">
                        Default Address
                      </label>
                      <input
                        autoComplete="street-address"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Street, city, state, postal code"
                        className={inputClass}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={loading}
                        className="h-11 px-6 rounded-full bg-[#191716] hover:bg-[#2f2a27] disabled:opacity-60 text-white text-sm font-semibold"
                      >
                        {loading ? 'Saving...' : 'Save Changes'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          closeAuth();
                        }}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#d92d20] hover:underline px-2 py-2"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </form>

                  <form onSubmit={handleChangePassword} className="space-y-3 pt-5 border-t border-stone-200">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      Change Password
                    </h3>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      placeholder="Current password"
                      value={currentPwd}
                      onChange={(e) => setCurrentPwd(e.target.value)}
                      className={inputClass}
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="New password (8+ characters)"
                      value={nextPwd}
                      onChange={(e) => setNextPwd(e.target.value)}
                      className={inputClass}
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="h-10 px-5 rounded-full border border-stone-300 hover:bg-stone-50 text-xs font-semibold text-[#191716]"
                    >
                      Update Password
                    </button>
                  </form>
                </div>
              )}

              {tab === 'addresses' && (
                <div className="space-y-4">
                  {addresses.length > 0 && (
                    <div className="space-y-2.5">
                      {addresses.map((addr) => (
                        <div
                          key={addr.id}
                          className="p-3.5 rounded-xl border border-stone-200 flex items-start justify-between gap-3"
                        >
                          <div className="text-xs space-y-0.5 min-w-0">
                            <p className="font-bold text-[#191716]">
                              {addr.label}{' '}
                              {addr.isDefault && (
                                <span className="text-[#1f8a4c] font-semibold">· Default</span>
                              )}
                            </p>
                            <p className="text-stone-700">
                              {addr.fullName} · {addr.phone}
                            </p>
                            <p className="text-stone-500">
                              {addr.street}, {addr.city}, {addr.state} {addr.postalCode}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteAddress(addr.id)}
                            aria-label="Delete address"
                            className="p-1.5 text-stone-400 hover:text-[#d92d20] shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={handleAddAddress}
                    className="space-y-2.5 bg-[#f8f4ef] p-4 rounded-xl"
                  >
                    <h3 className="text-xs font-bold text-[#191716] flex items-center gap-1.5">
                      <Plus className="w-3.5 h-3.5 text-[#b98a4b]" />
                      Add New Address
                    </h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        placeholder="Label (Home/Work)"
                        value={addrLabel}
                        onChange={(e) => setAddrLabel(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm"
                      />
                      <input
                        required
                        placeholder="Full name"
                        value={addrName}
                        onChange={(e) => setAddrName(e.target.value)}
                        className="h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm"
                      />
                    </div>
                    <input
                      required
                      type="tel"
                      placeholder="Phone number"
                      value={addrPhone}
                      onChange={(e) => setAddrPhone(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm"
                    />
                    <input
                      required
                      placeholder="Street address"
                      value={addrStreet}
                      onChange={(e) => setAddrStreet(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-stone-300 bg-white text-sm"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        required
                        placeholder="City"
                        value={addrCity}
                        onChange={(e) => setAddrCity(e.target.value)}
                        className="h-10 px-2.5 rounded-lg border border-stone-300 bg-white text-sm"
                      />
                      <input
                        required
                        placeholder="State"
                        value={addrState}
                        onChange={(e) => setAddrState(e.target.value)}
                        className="h-10 px-2.5 rounded-lg border border-stone-300 bg-white text-sm"
                      />
                      <input
                        required
                        inputMode="numeric"
                        placeholder="PIN"
                        value={addrPin}
                        onChange={(e) => setAddrPin(e.target.value)}
                        className="h-10 px-2.5 rounded-lg border border-stone-300 bg-white text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-10 rounded-full bg-[#191716] text-white text-xs font-semibold"
                    >
                      Save Address
                    </button>
                  </form>
                </div>
              )}

              {tab === 'orders' && (
                <div className="space-y-3">
                  {orders.length === 0 ? (
                    <p className="text-sm text-stone-500 py-8 text-center">
                      You have not placed any orders yet.
                    </p>
                  ) : (
                    orders.map((order) => {
                      const activeIdx = TRACKING_STEPS.findIndex((s) => s.key === order.orderStatus);
                      const isCancelled = order.orderStatus === 'cancelled';
                      return (
                        <div
                          key={order.id}
                          className="p-4 rounded-xl border border-stone-200 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[#191716] tabular-nums">
                              {order.orderNumber}
                            </span>
                            <span
                              className={`text-xs font-semibold capitalize ${
                                isCancelled ? 'text-[#d92d20]' : 'text-[#b98a4b]'
                              }`}
                            >
                              {order.orderStatus.replace(/_/g, ' ')} · {order.paymentStatus}
                            </span>
                          </div>
                          <p className="text-xs text-stone-500 tabular-nums">
                            {order.products.length} item(s) · Total {formatINR(order.totalAmount)}
                            {order.couponCode ? ` (Coupon: ${order.couponCode})` : ''} ·{' '}
                            {new Date(order.createdAt).toLocaleDateString()}
                          </p>
                          {!isCancelled && (
                            <div className="grid grid-cols-6 gap-1 pt-1">
                              {TRACKING_STEPS.map((step, idx) => (
                                <div key={step.key} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      idx <= activeIdx ? 'bg-[#b98a4b]' : 'bg-stone-200'
                                    }`}
                                  />
                                  <p
                                    className={`text-[9px] text-center truncate ${
                                      idx <= activeIdx ? 'text-[#191716] font-semibold' : 'text-stone-400'
                                    }`}
                                  >
                                    {step.label}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                          {order.orderStatus !== 'shipped' &&
                            order.orderStatus !== 'out_for_delivery' &&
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
                      );
                    })
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => switchTab('login')}
                  className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-colors ${
                    tab === 'login' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('register')}
                  className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-colors ${
                    tab === 'register' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                  }`}
                >
                  Create Account
                </button>
                {adminSetupRequired && (
                  <button
                    type="button"
                    onClick={() => switchTab('admin-setup')}
                    className={`flex-1 py-2.5 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 transition-colors ${
                      tab === 'admin-setup' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    Admin
                  </button>
                )}
              </div>

              {tab === 'login' && (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Email</label>
                    <input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      required
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={`${inputClass} pr-11`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-stone-500 hover:text-[#191716]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => switchTab('forgot')}
                      className="text-xs font-medium text-[#9c7138] hover:underline"
                    >
                      Forgot password?
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('register')}
                      className="text-xs text-stone-600 hover:underline"
                    >
                      New here? Sign up
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-full bg-[#191716] hover:bg-[#2f2a27] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                  >
                    {loading ? 'Signing In...' : 'Sign In'}
                  </button>
                </form>
              )}

              {tab === 'register' && (
                <form onSubmit={handleRegister} className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">
                      Full Name
                    </label>
                    <input
                      autoComplete="name"
                      required
                      placeholder="Your full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">Email</label>
                    <input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      required
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">
                        Password (8+ chars)
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={8}
                          placeholder="Min 8 characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className={`${inputClass} pr-10`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-stone-500 hover:text-[#191716]"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-stone-700 block mb-1">
                        Confirm Password
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        placeholder="Repeat password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">
                      Phone (optional)
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-11 rounded-full bg-[#191716] hover:bg-[#2f2a27] disabled:opacity-60 text-white text-sm font-semibold mt-1 transition-colors"
                  >
                    {loading ? 'Creating Account...' : 'Create Account'}
                  </button>
                  <p className="text-center text-xs text-stone-500 pt-1">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchTab('login')}
                      className="font-semibold text-[#191716] hover:underline"
                    >
                      Sign In
                    </button>
                  </p>
                </form>
              )}

              {tab === 'admin-setup' && (
                <form onSubmit={handleAdminSetup} className="space-y-3">
                  <p className="text-xs text-stone-600 leading-relaxed bg-[#f8f4ef] rounded-xl p-3">
                    One-time store setup: claim the initial administrator account. Once submitted,
                    this setup route locks permanently.
                  </p>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">
                      Admin Name
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Store Owner"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">
                      Admin Email
                    </label>
                    <input
                      type="email"
                      inputMode="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-stone-700 block mb-1">
                      Admin Password (8+ characters)
                    </label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={inputClass}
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
                        inputMode="email"
                        autoComplete="email"
                        required
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-11 rounded-full bg-[#191716] disabled:opacity-60 text-white text-sm font-semibold"
                    >
                      {loading ? 'Preparing...' : 'Send Reset Instructions'}
                    </button>
                  </form>

                  {forgotSubmitted && !generatedTokenHint && (
                    <p className="text-xs text-stone-600 bg-[#f8f4ef] rounded-xl p-3">
                      If an account matches that email, a reset token has been generated. In live
                      production, connect an email provider (Resend/SMTP) to deliver reset links
                      directly to customers.
                    </p>
                  )}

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
                        className="w-full h-11 px-3 rounded-xl border border-stone-300 text-xs font-mono"
                      />
                      <input
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password (8+ characters)"
                        className={inputClass}
                      />
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full h-11 rounded-full bg-[#b98a4b] text-white text-sm font-semibold"
                      >
                        Reset Password
                      </button>
                    </form>
                  )}

                  <button
                    type="button"
                    onClick={() => switchTab('login')}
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
