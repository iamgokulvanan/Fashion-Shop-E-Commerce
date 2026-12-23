import React, { useState } from 'react';
import { CheckCircle2, CreditCard, ShieldCheck, Truck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../services/api';
import type { Order, ShippingAddress } from '../types';
import { formatINR } from '../types';

export function CheckoutModal() {
  const {
    user,
    cart,
    checkoutOpen,
    setCheckoutOpen,
    openAuth,
    showToast,
    clearCart,
    refreshCatalog,
    setLastOrder,
  } = useStore();

  const [shipping, setShipping] = useState<ShippingAddress>({
    fullName: user?.name || '',
    phone: user?.phone || '',
    street: user?.address || '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [pendingPayment, setPendingPayment] = useState<{
    order: Order;
    razorpayOrderId: string;
    mode: 'live' | 'sandbox';
    sandboxPaymentId?: string;
    sandboxSignature?: string;
  } | null>(null);

  if (!checkoutOpen) return null;

  const handleClose = () => {
    setCheckoutOpen(false);
    setPendingPayment(null);
    setConfirmedOrder(null);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in or create an account to complete checkout.', 'info');
      setCheckoutOpen(false);
      openAuth('login');
      return;
    }

    setSubmitting(true);
    try {
      const orderRes = await api.createOrder(shipping, paymentMethod);
      const order = orderRes.data;

      if (paymentMethod === 'cod') {
        await clearCart();
        await refreshCatalog();
        setConfirmedOrder(order);
        setLastOrder(order);
        showToast(`Order ${order.orderNumber} confirmed!`);
        return;
      }

      const rzpRes = await api.createRazorpayOrder(order.id);
      setPendingPayment({
        order,
        razorpayOrderId: rzpRes.data.razorpayOrderId,
        mode: rzpRes.data.mode,
        sandboxPaymentId: rzpRes.data.sandboxPaymentId,
        sandboxSignature: rzpRes.data.sandboxSignature,
      });
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPayment = async () => {
    if (!pendingPayment) return;
    setSubmitting(true);
    try {
      const verified = await api.verifyRazorpayPayment({
        orderId: pendingPayment.order.id,
        razorpayOrderId: pendingPayment.razorpayOrderId,
        razorpayPaymentId: pendingPayment.sandboxPaymentId || '',
        razorpaySignature: pendingPayment.sandboxSignature || '',
      });
      await clearCart();
      await refreshCatalog();
      setPendingPayment(null);
      setConfirmedOrder(verified.data);
      setLastOrder(verified.data);
      showToast(`Payment verified for order ${verified.data.orderNumber}!`);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateFailure = async () => {
    if (!pendingPayment) return;
    setSubmitting(true);
    try {
      await api.markPaymentFailed(pendingPayment.order.id);
      showToast('Payment marked as failed. You can retry checkout anytime.', 'error');
      setPendingPayment(null);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="bg-white rounded-t-[24px] sm:rounded-[20px] max-w-[680px] w-full max-h-[92dvh] overflow-y-auto shadow-2xl">
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <h2 className="font-display text-xl font-bold text-[#191716]">
            {confirmedOrder ? 'Order Confirmed' : pendingPayment ? 'Complete Razorpay Payment' : 'Checkout'}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close checkout"
            className="w-9 h-9 rounded-full hover:bg-stone-100 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {confirmedOrder ? (
            <div className="text-center py-6 space-y-4">
              <CheckCircle2 className="w-14 h-14 text-[#1f8a4c] mx-auto" strokeWidth={1.6} />
              <h3 className="font-display text-2xl font-bold text-[#191716]">
                Order {confirmedOrder.orderNumber} Confirmed
              </h3>
              <p className="text-sm text-stone-600 max-w-md mx-auto">
                We’ve reserved your items and are preparing your shipment to{' '}
                {confirmedOrder.shippingAddress.city}, {confirmedOrder.shippingAddress.state}.
              </p>
              <div className="bg-[#f8f4ef] rounded-[14px] p-4 text-left max-w-md mx-auto space-y-2 text-sm tabular-nums">
                <div className="flex justify-between">
                  <span className="text-stone-600">Payment Method</span>
                  <span className="font-semibold uppercase">{confirmedOrder.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-600">Payment Status</span>
                  <span className="font-semibold capitalize">{confirmedOrder.paymentStatus}</span>
                </div>
                <div className="flex justify-between font-bold text-[#191716] pt-2 border-t border-stone-200">
                  <span>Total Paid / Due</span>
                  <span>{formatINR(confirmedOrder.totalAmount)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="px-7 py-2.5 rounded-full bg-[#191716] text-white text-sm font-semibold"
              >
                Continue Shopping
              </button>
            </div>
          ) : pendingPayment ? (
            <div className="space-y-5">
              <div className="bg-[#f8f4ef] rounded-[14px] p-5 space-y-2 tabular-nums">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-stone-600">Order Reference</span>
                  <span className="font-semibold text-[#191716]">{pendingPayment.order.orderNumber}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-stone-600">Razorpay Order ID</span>
                  <span className="font-mono text-xs text-[#191716]">
                    {pendingPayment.razorpayOrderId}
                  </span>
                </div>
                <div className="flex items-center justify-between text-base font-bold text-[#191716] pt-2 border-t border-[#e5d7c6]">
                  <span>Amount Due</span>
                  <span>{formatINR(pendingPayment.order.totalAmount)}</span>
                </div>
              </div>

              {pendingPayment.mode === 'sandbox' ? (
                <p className="text-xs text-stone-600 leading-relaxed bg-stone-50 border border-stone-200 rounded-lg p-3">
                  Live Razorpay keys are not set in environment variables, so this checkout runs in
                  HMAC-verified sandbox mode. Click below to verify the server-signed payment and
                  confirm your order.
                </p>
              ) : (
                <p className="text-xs text-stone-600 leading-relaxed">
                  Razorpay live order created. Complete payment via the Razorpay gateway and verify
                  the signature on the server.
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={submitting || pendingPayment.mode !== 'sandbox'}
                  onClick={handleVerifyPayment}
                  className="flex-1 h-11 rounded-full bg-[#b98a4b] hover:bg-[#9c7138] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {submitting ? 'Verifying...' : 'Verify Payment & Confirm Order'}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSimulateFailure}
                  className="h-11 px-5 rounded-full border border-stone-300 text-stone-700 hover:bg-stone-50 text-sm font-medium"
                >
                  Cancel / Fail
                </button>
              </div>
            </div>
          ) : !user ? (
            <div className="text-center py-8 space-y-4">
              <p className="text-sm text-stone-600">
                Sign in or create a FashionHub account so we can securely save your order, shipping
                details, and server-verified pricing.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCheckoutOpen(false);
                  openAuth('login');
                }}
                className="px-7 py-2.5 rounded-full bg-[#191716] text-white text-sm font-semibold"
              >
                Sign In to Checkout
              </button>
            </div>
          ) : (
            <form onSubmit={handlePlaceOrder} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Full Name</label>
                  <input
                    required
                    value={shipping.fullName}
                    onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Phone Number</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    value={shipping.phone}
                    onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Street Address</label>
                  <input
                    required
                    value={shipping.street}
                    onChange={(e) => setShipping({ ...shipping, street: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">City</label>
                  <input
                    required
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">State</label>
                  <input
                    required
                    value={shipping.state}
                    onChange={(e) => setShipping({ ...shipping, state: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Postal Code</label>
                  <input
                    inputMode="numeric"
                    required
                    value={shipping.postalCode}
                    onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Country</label>
                  <input
                    required
                    value={shipping.country}
                    onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-xl border border-stone-300 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#b98a4b]"
                  />
                </div>
              </div>

              {/* Payment Method */}
              <div>
                <span className="text-xs font-semibold text-stone-700 block mb-2">Payment Method</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('razorpay')}
                    className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                      paymentMethod === 'razorpay'
                        ? 'border-[#b98a4b] bg-[#f8f2ea]'
                        : 'border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    <CreditCard className="w-5 h-5 text-[#191716] shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-[#191716]">Razorpay Online</p>
                      <p className="text-xs text-stone-500">UPI, cards &amp; netbanking</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-colors ${
                      paymentMethod === 'cod'
                        ? 'border-[#b98a4b] bg-[#f8f2ea]'
                        : 'border-stone-200 hover:border-stone-400'
                    }`}
                  >
                    <Truck className="w-5 h-5 text-[#191716] shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-[#191716]">Cash on Delivery</p>
                      <p className="text-xs text-stone-500">Pay upon delivery</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Order Summary */}
              <div className="bg-[#f8f4ef] rounded-[12px] p-4 space-y-1.5 text-sm tabular-nums">
                <div className="flex justify-between text-stone-600">
                  <span>Items ({cart.itemCount})</span>
                  <span>{formatINR(cart.subtotal)}</span>
                </div>
                <div className="flex justify-between text-stone-600">
                  <span>Shipping</span>
                  <span>{cart.shippingFee === 0 ? 'Free' : formatINR(cart.shippingFee)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#191716] pt-2 border-t border-[#e5d7c6]">
                  <span>Total Payable</span>
                  <span>{formatINR(cart.totalAmount)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || cart.items.length === 0}
                className="w-full h-11 rounded-full bg-[#191716] hover:bg-[#2f2a27] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {submitting
                  ? 'Processing Order...'
                  : paymentMethod === 'razorpay'
                  ? `Pay ${formatINR(cart.totalAmount)} with Razorpay`
                  : `Place Order (${formatINR(cart.totalAmount)})`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
