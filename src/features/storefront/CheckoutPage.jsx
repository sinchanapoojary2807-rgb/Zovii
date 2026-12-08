import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, CreditCard, Lock, Plus, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../app/providers/CartProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { customerAccountService } from '../../services/customerAccountService';
import { checkoutService } from '../../services/checkoutService';
import { loadRazorpayCheckout, paymentService } from '../../services/paymentService';
import { usePageMetadata } from '../../utils/seo';
import { formatCurrency } from '../../utils/formatters';
import { validateIndianPhone, validateIndianPin } from '../../utils/validators';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Card';
import { FormField, Input, Select } from '../../components/forms/FormControls';

export function CheckoutPage() {
  usePageMetadata({ title: 'Checkout' });
  const { customerProfile } = useAuth();
  const { items: cartItems, refreshCart } = useCart();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState('standard');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const razorpayKeyConfigured = Boolean(import.meta.env.VITE_RAZORPAY_KEY_ID);
  const [paymentMethod, setPaymentMethod] = useState(() => (razorpayKeyConfigured ? 'razorpay' : 'cod'));
  const userTouchedPaymentRef = useRef(false);
  const [checkoutPrefs, setCheckoutPrefs] = useState({ codEnabled: true, onlinePaymentsEnabled: true });
  const [pendingRetryOrderId, setPendingRetryOrderId] = useState(null);

  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Inline new address form
  const [addingAddr, setAddingAddr] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    recipient_name: '',
    phone: '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    pin_code: '',
  });
  const [addrErrors, setAddrErrors] = useState({});

  // Persistent idempotency key per checkout attempt + synchronous double-click lock
  const generateIdempotencyKey = () =>
    typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const idempotencyKeyRef = useRef(generateIdempotencyKey());
  const placingRef = useRef(false);

  const loadAddresses = useCallback(async () => {
    if (!customerProfile?.id) return;
    const list = await customerAccountService.listAddresses(customerProfile.id);
    setAddresses(list);
    if (list.length > 0 && !selectedAddressId) {
      const def = list.find((a) => a.is_default_shipping) || list[0];
      setSelectedAddressId(def.id);
    }
  }, [customerProfile?.id, selectedAddressId]);

  useEffect(() => {
    loadAddresses().catch(() => {});
    checkoutService.getCheckoutPreferences().then(setCheckoutPrefs).catch(() => {});
  }, [loadAddresses]);

  const evaluateCheckout = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const res = await checkoutService.validateCheckout({
        shippingAddressId: selectedAddressId || null,
        deliveryMethod,
        couponCode: appliedCoupon,
      });
      setSummary(res);
    } catch (err) {
      addToast({ type: 'error', title: 'Checkout calculation error', message: err.message });
    } finally {
      setLoadingSummary(false);
    }
  }, [selectedAddressId, deliveryMethod, appliedCoupon, addToast]);

  useEffect(() => {
    evaluateCheckout();
  }, [evaluateCheckout, cartItems.length]);

  useEffect(() => {
    setPendingRetryOrderId(null);
    idempotencyKeyRef.current = generateIdempotencyKey();
  }, [selectedAddressId, deliveryMethod, appliedCoupon, cartItems.length, paymentMethod]);

  useEffect(() => {
    if (userTouchedPaymentRef.current || !summary) return;
    const canCod = Boolean(summary.cod_available && checkoutPrefs.codEnabled);
    const canOnline = Boolean(checkoutPrefs.onlinePaymentsEnabled);
    if (!razorpayKeyConfigured && canCod) {
      setPaymentMethod('cod');
    } else if (!canCod && canOnline) {
      setPaymentMethod('razorpay');
    }
  }, [summary, checkoutPrefs.codEnabled, checkoutPrefs.onlinePaymentsEnabled, razorpayKeyConfigured]);

  const handleAddAddress = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!addrForm.recipient_name.trim()) errs.recipient_name = 'Recipient name required.';
    const phoneErr = validateIndianPhone(addrForm.phone);
    if (phoneErr) errs.phone = phoneErr;
    if (!addrForm.address_line1.trim()) errs.address_line1 = 'Address line 1 required.';
    if (!addrForm.city.trim()) errs.city = 'City required.';
    if (!addrForm.state.trim()) errs.state = 'State required.';
    const pinErr = validateIndianPin(addrForm.pin_code);
    if (pinErr) errs.pin_code = pinErr;

    if (Object.keys(errs).length) {
      setAddrErrors(errs);
      return;
    }

    try {
      const saved = await customerAccountService.saveAddress(customerProfile.id, {
        ...addrForm,
        is_default_shipping: addresses.length === 0,
      });
      setAddresses((prev) => [saved, ...prev]);
      setSelectedAddressId(saved.id);
      setAddingAddr(false);
      setAddrErrors({});
      addToast({ type: 'success', title: 'Delivery address saved' });
    } catch (err) {
      addToast({ type: 'error', title: 'Could not save address', message: err.message });
    }
  };

  const handlePlaceOrder = async () => {
    if (placingRef.current || placingOrder) return;
    if (!selectedAddressId) {
      addToast({ type: 'error', title: 'Address required', message: 'Please select or add a delivery address.' });
      return;
    }
    placingRef.current = true;
    setPlacingOrder(true);
    try {
      if (paymentMethod === 'cod') {
        const res = await checkoutService.placeOrder({
          shippingAddressId: selectedAddressId,
          billingAddressId: selectedAddressId,
          deliveryMethod,
          couponCode: appliedCoupon,
          paymentMethod: 'cod',
          idempotencyKey: idempotencyKeyRef.current,
        });
        await refreshCart();
        placingRef.current = false;
        navigate(`/order-success/${res.order_id}`, {
          replace: true,
          state: { orderNumber: res.order_number, paymentStatus: 'cod_pending' },
        });
        return;
      }

      // Online Payment via Trusted Razorpay Edge Function
      const rzpOrder = await paymentService.createRazorpayOrder({
        shippingAddressId: selectedAddressId,
        billingAddressId: selectedAddressId,
        deliveryMethod,
        couponCode: appliedCoupon,
        idempotencyKey: idempotencyKeyRef.current,
        ...(pendingRetryOrderId ? { existingOrderId: pendingRetryOrderId } : {}),
      });
      const RazorpaySDK = await loadRazorpayCheckout();

      setPendingRetryOrderId(rzpOrder.orderId);

      const options = {
        key: rzpOrder.keyId,
        amount: rzpOrder.amountPaise,
        currency: rzpOrder.currency || 'INR',
        name: 'ZOVII',
        description: `Order ${rzpOrder.orderNumber}`,
        order_id: rzpOrder.razorpayOrderId,
        prefill: {
          name: rzpOrder.customerName || customerProfile?.full_name || '',
          email: rzpOrder.customerEmail || '',
          contact: rzpOrder.customerPhone || '',
        },
        theme: { color: '#596553' },
        modal: {
          ondismiss: () => {
            placingRef.current = false;
            setPlacingOrder(false);
            addToast({
              type: 'info',
              title: 'Payment window closed',
              message: `Order ${rzpOrder.orderNumber} is awaiting payment. Click Retry Online Payment to resume safely.`,
            });
          },
        },
        handler: async (response) => {
          try {
            const verified = await paymentService.verifyRazorpayPayment({
              orderId: rzpOrder.orderId,
              attemptId: rzpOrder.attemptId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            await refreshCart();
            placingRef.current = false;
            navigate(`/order-success/${rzpOrder.orderId}`, {
              replace: true,
              state: {
                orderNumber: verified.orderNumber || rzpOrder.orderNumber,
                paymentId: verified.paymentId,
                paymentStatus: verified.status,
              },
            });
          } catch (verErr) {
            placingRef.current = false;
            setPlacingOrder(false);
            addToast({
              type: 'error',
              title: 'Payment verification failed',
              message: verErr.message,
            });
          }
        },
      };

      const instance = new RazorpaySDK(options);
      instance.on('payment.failed', (resp) => {
        placingRef.current = false;
        setPlacingOrder(false);
        addToast({
          type: 'error',
          title: 'Payment unsuccessful',
          message: resp?.error?.description || 'Please try again or choose another payment method.',
        });
      });
      instance.open();
    } catch (err) {
      placingRef.current = false;
      setPlacingOrder(false);
      addToast({ type: 'error', title: 'Checkout failed', message: err.message });
    }
  };

  const canPlaceOrder = Boolean(
    summary &&
      summary.items?.length > 0 &&
      !summary.has_stock_issue &&
      summary.serviceable &&
      ((paymentMethod === 'cod' && summary.cod_available && checkoutPrefs.codEnabled) ||
        (paymentMethod === 'razorpay' && checkoutPrefs.onlinePaymentsEnabled))
  );

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-10 py-10">
      <div className="mb-6 flex items-center justify-between border-b border-border pb-4">
        <h1 className="font-serif text-3xl font-medium text-ink">Secure Checkout</h1>
        <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
          <Lock className="h-3.5 w-3.5" /> Server-Validated Totals
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1: Delivery Address */}
          <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-medium text-ink">1. Delivery Address</h2>
              <Button size="sm" variant="secondary" onClick={() => setAddingAddr((v) => !v)}>
                <Plus className="h-3.5 w-3.5" /> {addingAddr ? 'Cancel' : 'New Address'}
              </Button>
            </div>

            {addingAddr && (
              <form onSubmit={handleAddAddress} className="rounded border border-border bg-canvas/50 p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Recipient Name" id="ca-name" required error={addrErrors.recipient_name}>
                    <Input id="ca-name" value={addrForm.recipient_name} onChange={(e) => setAddrForm((f) => ({ ...f, recipient_name: e.target.value }))} />
                  </FormField>
                  <FormField label="Mobile Number" id="ca-phone" required error={addrErrors.phone}>
                    <Input id="ca-phone" value={addrForm.phone} onChange={(e) => setAddrForm((f) => ({ ...f, phone: e.target.value }))} placeholder="9876543210" />
                  </FormField>
                  <FormField label="Address Line 1" id="ca-l1" required error={addrErrors.address_line1} className="sm:col-span-2">
                    <Input id="ca-l1" value={addrForm.address_line1} onChange={(e) => setAddrForm((f) => ({ ...f, address_line1: e.target.value }))} />
                  </FormField>
                  <FormField label="City" id="ca-city" required error={addrErrors.city}>
                    <Input id="ca-city" value={addrForm.city} onChange={(e) => setAddrForm((f) => ({ ...f, city: e.target.value }))} />
                  </FormField>
                  <FormField label="State" id="ca-state" required error={addrErrors.state}>
                    <Input id="ca-state" value={addrForm.state} onChange={(e) => setAddrForm((f) => ({ ...f, state: e.target.value }))} />
                  </FormField>
                  <FormField label="PIN Code" id="ca-pin" required error={addrErrors.pin_code}>
                    <Input id="ca-pin" value={addrForm.pin_code} onChange={(e) => setAddrForm((f) => ({ ...f, pin_code: e.target.value }))} placeholder="560001" />
                  </FormField>
                </div>
                <Button type="submit" size="sm">Save Address</Button>
              </form>
            )}

            {addresses.length === 0 ? (
              <p className="text-xs text-ink-muted">No saved addresses yet. Add a delivery address above.</p>
            ) : (
              <div className="space-y-2.5">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`flex items-start gap-3 rounded-md border p-3.5 cursor-pointer text-xs ${
                      selectedAddressId === addr.id ? 'border-ink bg-canvas/70' : 'border-border'
                    }`}
                  >
                    <input
                      type="radio"
                      name="shipping-address"
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                      className="mt-0.5 accent-[#171715]"
                    />
                    <div>
                      <p className="font-semibold text-ink">
                        {addr.recipient_name} <Badge tone="neutral">{addr.label}</Badge>
                      </p>
                      <p className="text-ink-muted mt-0.5">
                        {addr.address_line1}, {addr.city}, {addr.state} — {addr.pin_code}
                      </p>
                      <p className="text-ink-muted">Phone: {addr.phone}</p>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </section>

          {/* Step 2: Delivery Method */}
          <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
            <h2 className="font-serif text-xl font-medium text-ink">2. Delivery &amp; Serviceability</h2>
            <FormField label="Delivery Speed" id="chk-deliv">
              <Select id="chk-deliv" value={deliveryMethod} onChange={(e) => setDeliveryMethod(e.target.value)}>
                <option value="standard">Standard Delivery</option>
                <option value="express">Express Delivery</option>
              </Select>
            </FormField>
            {summary && (
              <p className={`text-xs ${summary.serviceable ? 'text-success' : 'text-warning'}`}>
                {summary.shipping_note}
              </p>
            )}
          </section>

          {/* Step 3: Payment Method (Razorpay Online + Verified COD) */}
          <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
            <h2 className="font-serif text-xl font-medium text-ink">3. Payment Method</h2>
            {checkoutPrefs.onlinePaymentsEnabled && (
              <label
                className={`flex items-start gap-3 rounded-md border p-3.5 cursor-pointer text-xs ${
                  paymentMethod === 'razorpay' ? 'border-ink bg-canvas/60' : 'border-border'
                }`}
              >
                <input
                  type="radio"
                  name="pay-method"
                  checked={paymentMethod === 'razorpay'}
                  onChange={() => {
                    userTouchedPaymentRef.current = true;
                    setPaymentMethod('razorpay');
                  }}
                  className="mt-0.5 accent-[#171715]"
                />
                <div className="space-y-0.5">
                  <p className="font-semibold text-ink flex items-center gap-1.5">
                    <CreditCard className="h-3.5 w-3.5 text-sage-dark" /> Pay Online (UPI, Cards, Net Banking, Wallets)
                  </p>
                  <p className="text-ink-muted">Secured by Razorpay with server-verified payment capture.</p>
                  {!razorpayKeyConfigured && (
                    <p className="text-[11px] text-[#7D5A2C] pt-0.5">
                      Online payment completes once Razorpay keys & Edge Functions are configured. Cash on Delivery works right away.
                    </p>
                  )}
                </div>
              </label>
            )}
            {summary?.cod_available && checkoutPrefs.codEnabled ? (
              <label
                className={`flex items-start gap-3 rounded-md border p-3.5 cursor-pointer text-xs ${
                  paymentMethod === 'cod' ? 'border-ink bg-canvas/60' : 'border-border'
                }`}
              >
                <input
                  type="radio"
                  name="pay-method"
                  checked={paymentMethod === 'cod'}
                  onChange={() => {
                    userTouchedPaymentRef.current = true;
                    setPaymentMethod('cod');
                  }}
                  className="mt-0.5 accent-[#171715]"
                />
                <div>
                  <p className="font-semibold text-ink">Cash on Delivery (COD)</p>
                  <p className="text-ink-muted mt-0.5">Pay on delivery. Recorded as <code>cod_pending</code>.</p>
                </div>
              </label>
            ) : (
              <div className="rounded-md border border-[#DFC79F] bg-[#F5EBDC] p-3.5 text-xs text-[#5B3D16] flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Cash on Delivery Unavailable</p>
                  <p className="mt-0.5">
                    COD is not enabled for this delivery PIN code or business setting. Please pay online above.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-5">
          <div className="rounded-lg border border-border bg-surface p-6 space-y-4 sticky top-24">
            <h2 className="font-serif text-xl font-medium text-ink">Order Summary</h2>

            {loadingSummary ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : !summary || !summary.items?.length ? (
              <div className="text-xs text-ink-muted space-y-2">
                <p>Your bag is empty.</p>
                <Link to="/shop" className="text-sage-dark underline">Return to Shop</Link>
              </div>
            ) : (
              <>
                <div className="divide-y divide-border max-h-56 overflow-y-auto">
                  {summary.items.map((it) => (
                    <div key={it.cart_item_id} className="flex justify-between py-2 text-xs">
                      <div>
                        <p className="font-medium text-ink">{it.title} × {it.quantity}</p>
                        <p className="text-ink-muted">{it.variant_title}</p>
                        {!it.is_available && <p className="text-danger">Out of stock</p>}
                      </div>
                      <span className="font-medium tabular-nums">{formatCurrency(it.line_total)}</span>
                    </div>
                  ))}
                </div>

                {/* Coupon */}
                <div className="flex gap-2 border-t border-border pt-3">
                  <Input
                    aria-label="Coupon code"
                    placeholder="Coupon code"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  />
                  <Button
                    size="md"
                    variant="secondary"
                    onClick={() => setAppliedCoupon(couponInput.trim())}
                  >
                    Apply
                  </Button>
                </div>
                {summary.coupon_error && <p className="text-xs text-danger">{summary.coupon_error}</p>}
                {summary.coupon_code && !summary.coupon_error && (
                  <p className="text-xs text-success flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Coupon {summary.coupon_code} applied!
                  </p>
                )}

                <div className="space-y-1.5 border-t border-border pt-3 text-sm tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Subtotal</span>
                    <span>{formatCurrency(summary.subtotal)}</span>
                  </div>
                  {Number(summary.discount_total) > 0 && (
                    <div className="flex justify-between text-success">
                      <span>Discount</span>
                      <span>−{formatCurrency(summary.discount_total)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Shipping</span>
                    <span>{summary.serviceable ? formatCurrency(summary.shipping_total) : '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Tax (GST)</span>
                    <span>
                      {summary.tax_status === 'verified'
                        ? formatCurrency(summary.tax_total)
                        : 'Pending verification'}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                    <span>Total Payable</span>
                    <span>{formatCurrency(summary.grand_total)}</span>
                  </div>
                </div>

                <Button
                  size="lg"
                  className="w-full"
                  disabled={!canPlaceOrder}
                  loading={placingOrder}
                  onClick={handlePlaceOrder}
                >
                  <ShieldCheck className="h-4 w-4" />
                  {paymentMethod === 'cod'
                    ? 'Place Order (COD)'
                    : pendingRetryOrderId
                      ? 'Retry Online Payment'
                      : 'Pay & Place Order'}
                </Button>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
