import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { api } from '../../services/api';

const ALLOWED_ADMIN_EMAIL = 'iamgokulvanan@gmail.com';

export function AdminAuthGate() {
  const { syncGuestDataAfterAuth, setActivePage, showToast, user, logout } = useStore();
  const [setupRequired, setSetupRequired] = useState(false);
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getAdminStatus()
      .then((res) => {
        setSetupRequired(res.data.setupRequired);
        if (res.data.setupRequired) setMode('setup');
      })
      .catch(() => {});
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(email.trim(), password);
      if (
        res.data.user.role !== 'admin' ||
        res.data.user.email.toLowerCase() !== ALLOWED_ADMIN_EMAIL
      ) {
        await api.logout().catch(() => {});
        setError('Access denied. Admin Dashboard is restricted to the authorized owner account only.');
        return;
      }
      await syncGuestDataAfterAuth(res.data.token, res.data.user);
      showToast(`Signed in to Admin Console as ${res.data.user.name}`);
    } catch (err) {
      setError((err as Error).message || 'Invalid admin credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (email.trim().toLowerCase() !== ALLOWED_ADMIN_EMAIL) {
      setError('Only the authorized owner email can claim admin access.');
      return;
    }
    if (password.length < 8) {
      setError('Admin password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.setupInitialAdmin({
        name: name.trim() || 'Store Administrator',
        email: email.trim(),
        password,
      });
      await syncGuestDataAfterAuth(res.data.token, res.data.user);
      showToast('Administrator account created and locked successfully.');
    } catch (err) {
      setError((err as Error).message || 'Could not complete admin setup.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] bg-[#f6f4f1] flex items-center justify-center px-4 py-12 flex-1">
      <div className="w-full max-w-[920px] grid grid-cols-1 md:grid-cols-2 rounded-[24px] overflow-hidden shadow-2xl border border-stone-200 bg-white">
        {/* Left Charcoal Editorial Panel */}
        <div className="bg-[#161413] text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#d4a562] bg-white/5 border border-white/10 px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              FashionHub Operations
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold mt-5 leading-tight">
              Admin Command Console
            </h1>
            <p className="text-sm text-stone-400 mt-3 leading-relaxed">
              Manage your catalog, live inventory, orders, coupons, customers, and real-time revenue
              analytics from one secure workspace.
            </p>
          </div>

          <div className="space-y-3 text-xs text-stone-400 border-t border-white/10 pt-5">
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#b98a4b] shrink-0" />
              <span>Role-based backend protection · JWT + HTTP-only cookies</span>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('home')}
              className="inline-flex items-center gap-1.5 text-stone-300 hover:text-white transition-colors pt-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Storefront
            </button>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-10 flex flex-col justify-center space-y-5">
          {user && user.role !== 'admin' && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <p>
                Signed in as customer <strong>{user.email}</strong>. Please sign out or enter
                authorized administrator credentials below.
              </p>
              <button
                type="button"
                onClick={logout}
                className="font-semibold text-[#191716] underline"
              >
                Sign out current account
              </button>
            </div>
          )}

          {setupRequired && (
            <div className="flex gap-1 p-1 bg-stone-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('login');
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'login' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                }`}
              >
                Admin Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('setup');
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'setup' ? 'bg-white text-[#191716] shadow-sm' : 'text-stone-600'
                }`}
              >
                Initial Setup
              </button>
            </div>
          )}

          <div>
            <h2 className="font-display text-2xl font-bold text-[#191716]">
              {mode === 'setup' ? 'Claim Admin Account' : 'Administrator Sign In'}
            </h2>
            <p className="text-xs text-stone-500 mt-1">
              {mode === 'setup'
                ? 'One-time setup locks permanently once submitted.'
                : 'Only authorized admin accounts can access this panel.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#b42318]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={mode === 'setup' ? handleSetup : handleLogin} className="space-y-3.5">
            {mode === 'setup' && (
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Store Owner"
                  className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                />
              </div>
            )}
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Admin Email</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@fashionhub.store"
                className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  minLength={mode === 'setup' ? 8 : 1}
                  autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 px-3.5 pr-11 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-stone-500 hover:text-[#191716]"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-full bg-[#191716] hover:bg-[#2f2a27] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {loading
                ? 'Verifying...'
                : mode === 'setup'
                ? 'Create & Lock Admin Account'
                : 'Sign In to Dashboard'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
