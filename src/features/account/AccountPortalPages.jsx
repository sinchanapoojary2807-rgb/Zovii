import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, ExternalLink, FileText, LogOut, MapPin, Package, Plus, Star, Trash2, User } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../app/providers/ToastProvider';
import { customerAccountService } from '../../services/customerAccountService';
import { loadRazorpayCheckout, paymentService } from '../../services/paymentService';
import { usePageMetadata } from '../../utils/seo';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { validateIndianPhone, validateIndianPin } from '../../utils/validators';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState, ErrorState } from '../../components/feedback/States';
import { InvoicePreviewModal } from '../../components/feedback/InvoicePreviewModal';
import { Checkbox, FormField, Input } from '../../components/forms/FormControls';

export const ORDER_TRACKING_STAGES = [
  { key: 'pending', label: 'Order Placed' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

export function getTrackingStageIndex(orderStatus, shipmentStatus) {
  if (orderStatus === 'cancelled' || orderStatus === 'returned') return -1;
  if (orderStatus === 'delivered' || shipmentStatus === 'delivered') return 4;
  if (orderStatus === 'shipped' || ['in_transit', 'out_for_delivery'].includes(shipmentStatus)) return 3;
  if (orderStatus === 'packed' || shipmentStatus === 'label_created') return 2;
  if (orderStatus === 'processing' || orderStatus === 'confirmed') return 1;
  return 0;
}

export function AccountLayout() {
  const { customerProfile, user, signOut } = useAuth();
  const navItems = [
    { to: '/account/profile', label: 'Profile', icon: User },
    { to: '/account/addresses', label: 'Saved Addresses', icon: MapPin },
    { to: '/account/orders', label: 'My Orders', icon: Package },
    { to: '/account/reviews', label: 'My Reviews', icon: Star },
  ];

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-10 py-10">
      <div className="mb-8 border-b border-border pb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-medium text-ink">
            Hello, {customerProfile?.full_name || user?.email}
          </h1>
          <p className="text-xs text-ink-muted">{customerProfile?.customer_code || user?.email}</p>
        </div>
        <Button size="sm" variant="secondary" onClick={signOut}>
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <aside className="md:col-span-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-[6px] px-3.5 py-2.5 text-sm transition-colors ${
                    isActive ? 'bg-sage-dark text-white font-medium' : 'text-ink hover:bg-surface-muted'
                  }`
                }
              >
                <Icon className="h-4 w-4" strokeWidth={1.6} />
                {item.label}
              </NavLink>
            );
          })}
        </aside>
        <div className="md:col-span-9">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

export function AccountProfilePage() {
  usePageMetadata({ title: 'My Profile' });
  const { customerProfile, user, sendPasswordReset, refreshContext } = useAuth();
  const { addToast } = useToast();
  const [fullName, setFullName] = useState(customerProfile?.full_name || '');
  const [phone, setPhone] = useState(customerProfile?.phone || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(customerProfile?.full_name || '');
    setPhone(customerProfile?.phone || '');
  }, [customerProfile]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (phone.trim()) {
      const phoneErr = validateIndianPhone(phone);
      if (phoneErr) {
        addToast({ type: 'error', title: 'Invalid phone', message: phoneErr });
        return;
      }
    }
    setSaving(true);
    try {
      const cp = customerProfile || (await customerAccountService.ensureProfile());
      await customerAccountService.updateProfile(cp.id, { full_name: fullName, phone });
      await refreshContext();
      addToast({ type: 'success', title: 'Profile updated' });
    } catch (err) {
      addToast({ type: 'error', title: 'Update failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg border border-border bg-surface p-6 space-y-6">
      <h2 className="font-serif text-2xl font-medium text-ink">Profile Details</h2>
      <form onSubmit={handleSave} className="space-y-4 max-w-md">
        <FormField label="Full Name" id="prof-name" required>
          <Input id="prof-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </FormField>
        <FormField label="Email Address" id="prof-email">
          <Input id="prof-email" value={user?.email || ''} disabled />
        </FormField>
        <FormField label="Mobile Number" id="prof-phone">
          <Input id="prof-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" />
        </FormField>
        <Button type="submit" loading={saving}>Save Changes</Button>
      </form>

      <div className="border-t border-border pt-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink">Password &amp; Security</p>
          <p className="text-xs text-ink-muted">Send a password reset link to {user?.email}.</p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            await sendPasswordReset(user.email, '/reset-password');
            addToast({ type: 'success', title: 'Reset link sent', message: `Check ${user.email}` });
          }}
        >
          Send Password Reset Email
        </Button>
      </div>
    </div>
  );
}

const EMPTY_ADDR = {
  label: 'Home',
  recipient_name: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  landmark: '',
  city: '',
  state: '',
  pin_code: '',
  is_default_shipping: false,
  is_default_billing: false,
};

export function AccountAddressesPage() {
  usePageMetadata({ title: 'Saved Addresses' });
  const { customerProfile } = useAuth();
  const { addToast } = useToast();
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_ADDR);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cp = customerProfile || (await customerAccountService.ensureProfile());
      setAddresses(await customerAccountService.listAddresses(cp.id));
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [customerProfile, addToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.recipient_name.trim()) errs.recipient_name = 'Recipient name required.';
    const phoneErr = validateIndianPhone(form.phone);
    if (phoneErr) errs.phone = phoneErr;
    if (!form.address_line1.trim()) errs.address_line1 = 'Address line 1 required.';
    if (!form.city.trim()) errs.city = 'City required.';
    if (!form.state.trim()) errs.state = 'State required.';
    const pinErr = validateIndianPin(form.pin_code);
    if (pinErr) errs.pin_code = pinErr;

    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    setSaving(true);
    try {
      const cp = customerProfile || (await customerAccountService.ensureProfile());
      await customerAccountService.saveAddress(cp.id, {
        ...(editing ? { id: editing.id } : {}),
        ...form,
      });
      addToast({ type: 'success', title: 'Address saved' });
      setShowForm(false);
      setEditing(null);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl font-medium text-ink">Saved Addresses</h2>
        <Button size="sm" onClick={() => { setEditing(null); setForm(EMPTY_ADDR); setErrors({}); setShowForm((v) => !v); }}>
          <Plus className="h-3.5 w-3.5" /> {showForm ? 'Cancel' : 'Add Address'}
        </Button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="rounded-lg border border-border bg-surface p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Label" id="ad-lbl"><Input id="ad-lbl" value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} /></FormField>
            <FormField label="Recipient Name" id="ad-rec" required error={errors.recipient_name}><Input id="ad-rec" value={form.recipient_name} onChange={(e) => setForm((f) => ({ ...f, recipient_name: e.target.value }))} /></FormField>
            <FormField label="Phone" id="ad-ph" required error={errors.phone}><Input id="ad-ph" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></FormField>
            <FormField label="PIN Code" id="ad-pin" required error={errors.pin_code}><Input id="ad-pin" value={form.pin_code} onChange={(e) => setForm((f) => ({ ...f, pin_code: e.target.value }))} /></FormField>
            <FormField label="Address Line 1" id="ad-l1" required error={errors.address_line1} className="sm:col-span-2"><Input id="ad-l1" value={form.address_line1} onChange={(e) => setForm((f) => ({ ...f, address_line1: e.target.value }))} /></FormField>
            <FormField label="Address Line 2" id="ad-l2"><Input id="ad-l2" value={form.address_line2} onChange={(e) => setForm((f) => ({ ...f, address_line2: e.target.value }))} /></FormField>
            <FormField label="Landmark" id="ad-lm"><Input id="ad-lm" value={form.landmark} onChange={(e) => setForm((f) => ({ ...f, landmark: e.target.value }))} /></FormField>
            <FormField label="City" id="ad-city" required error={errors.city}><Input id="ad-city" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} /></FormField>
            <FormField label="State" id="ad-state" required error={errors.state}><Input id="ad-state" value={form.state} onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))} /></FormField>
          </div>
          <div className="flex flex-wrap gap-4">
            <Checkbox id="ad-defs" label="Default shipping address" checked={form.is_default_shipping} onChange={(e) => setForm((f) => ({ ...f, is_default_shipping: e.target.checked }))} />
            <Checkbox id="ad-defb" label="Default billing address" checked={form.is_default_billing} onChange={(e) => setForm((f) => ({ ...f, is_default_billing: e.target.checked }))} />
          </div>
          <Button type="submit" loading={saving}>Save Address</Button>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-ink-muted">Loading addresses...</p>
      ) : addresses.length === 0 ? (
        <EmptyState title="No saved addresses" description="Add a delivery address for faster checkout." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {addresses.map((a) => (
            <div key={a.id} className="rounded-lg border border-border bg-surface p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-ink">{a.recipient_name}</span>
                <div className="flex gap-1">
                  <Badge tone="neutral">{a.label}</Badge>
                  {a.is_default_shipping && <Badge tone="sage">Default Shipping</Badge>}
                </div>
              </div>
              <p className="text-ink-muted">{a.address_line1}{a.address_line2 ? `, ${a.address_line2}` : ''}</p>
              <p className="text-ink-muted">{a.city}, {a.state} — {a.pin_code}</p>
              <p className="text-ink-muted">Phone: {a.phone}</p>
              <div className="flex gap-2 pt-2 border-t border-border">
                <Button size="sm" variant="secondary" onClick={() => { setEditing(a); setForm({ ...EMPTY_ADDR, ...a }); setShowForm(true); }}>Edit</Button>
                <Button size="sm" variant="ghost" onClick={async () => { await customerAccountService.deleteAddress(a.id); load(); }}>Delete</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AccountOrdersPage() {
  usePageMetadata({ title: 'My Orders' });
  const { customerProfile } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const cp = customerProfile || (await customerAccountService.ensureProfile());
        setOrders(await customerAccountService.listMyOrders(cp.id));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [customerProfile]);

  return (
    <div className="space-y-4">
      <h2 className="font-serif text-2xl font-medium text-ink">Order History</h2>
      {loading ? (
        <p className="text-sm text-ink-muted">Loading orders...</p>
      ) : error ? (
        <ErrorState message={error} />
      ) : orders.length === 0 ? (
        <EmptyState title="No orders placed yet" description="Orders you place on ZOVII will appear here with live tracking." />
      ) : (
        <div className="space-y-3">
          {orders.map((ord) => (
            <Link
              key={ord.id}
              to={`/account/orders/${ord.id}`}
              className="block rounded-lg border border-border bg-surface p-4 hover:border-ink transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-semibold text-ink">{ord.order_number}</p>
                  <p className="text-xs text-ink-muted">Placed {formatDate(ord.placed_at, true)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={ord.order_status === 'cancelled' ? 'error' : 'sage'}>{ord.order_status}</Badge>
                  <span className="text-sm font-semibold tabular-nums">{formatCurrency(ord.grand_total)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function AccountOrderDetailPage() {
  usePageMetadata({ title: 'Order Details' });
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryingPay, setRetryingPay] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);

  const loadDetail = useCallback(() => {
    setLoading(true);
    customerAccountService
      .getMyOrderDetail(orderId)
      .then(setDetail)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [orderId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (loading) return <p className="text-sm text-ink-muted">Loading order details...</p>;
  if (error) return <ErrorState message={error} />;
  if (!detail?.order) return <EmptyState title="Order not found" description="You may only view orders belonging to your account." />;

  const { order, items, history, shipments, payments = [], refunds = [], invoices = [] } = detail;
  const shipment = shipments?.[0] || null;
  const activeStage = getTrackingStageIndex(order.order_status, shipment?.status);
  const activeInvoice = invoices?.[0] || null;
  const canRetryPayment =
    order.order_status === 'pending' &&
    ['pending', 'failed'].includes(order.payment_status) &&
    order.payment_provider === 'razorpay';

  const handleRetryPayment = async () => {
    if (retryingPay) return;
    setRetryingPay(true);
    try {
      const rzpOrder = await paymentService.createRazorpayOrder({ existingOrderId: order.id });
      const RazorpaySDK = await loadRazorpayCheckout();
      const instance = new RazorpaySDK({
        key: rzpOrder.keyId,
        amount: rzpOrder.amountPaise,
        currency: rzpOrder.currency || 'INR',
        name: 'ZOVII',
        description: `Retry Order ${rzpOrder.orderNumber}`,
        order_id: rzpOrder.razorpayOrderId,
        prefill: { name: rzpOrder.customerName, email: rzpOrder.customerEmail, contact: rzpOrder.customerPhone },
        theme: { color: '#596553' },
        modal: { ondismiss: () => setRetryingPay(false) },
        handler: async (response) => {
          try {
            const ver = await paymentService.verifyRazorpayPayment({
              orderId: order.id,
              attemptId: rzpOrder.attemptId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            addToast({ type: 'success', title: 'Payment verified', message: `Payment ID: ${ver.paymentId}` });
            navigate(`/order-success/${order.id}`, { state: { orderNumber: order.order_number, paymentId: ver.paymentId, paymentStatus: ver.status } });
          } catch (verErr) {
            setRetryingPay(false);
            addToast({ type: 'error', title: 'Verification failed', message: verErr.message });
          }
        },
      });
      instance.on('payment.failed', (resp) => {
        setRetryingPay(false);
        addToast({
          type: 'error',
          title: 'Payment unsuccessful',
          message: resp?.error?.description || 'Please try again or choose another payment method.',
        });
      });
      instance.open();
    } catch (err) {
      setRetryingPay(false);
      addToast({ type: 'error', title: 'Could not launch payment', message: err.message });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-medium text-ink">Order {order.order_number}</h2>
          <p className="text-xs text-ink-muted">Placed on {formatDate(order.placed_at, true)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={order.order_status === 'cancelled' ? 'error' : 'sage'}>Order: {order.order_status}</Badge>
          <Badge tone={order.payment_status === 'paid' ? 'success' : 'neutral'}>Payment: {order.payment_status}</Badge>
          {activeInvoice && (
            <Button size="sm" variant="secondary" onClick={() => setInvoiceModalOpen(true)}>
              <FileText className="h-3.5 w-3.5" /> Tax Invoice
            </Button>
          )}
          {canRetryPayment && (
            <Button size="sm" loading={retryingPay} onClick={handleRetryPayment}>
              <CreditCard className="h-3.5 w-3.5" /> Retry Payment
            </Button>
          )}
        </div>
      </div>

      {/* Order Tracking Stages */}
      <div className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <h3 className="font-serif text-lg font-medium text-ink">Order Tracking</h3>
        {order.order_status === 'cancelled' ? (
          <p className="text-xs text-danger">
            This order was cancelled{order.cancellation_reason ? `: ${order.cancellation_reason}` : '.'}
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {ORDER_TRACKING_STAGES.map((stage, idx) => {
              const reached = idx <= activeStage;
              return (
                <div key={stage.key} className={`rounded border p-3 text-xs ${reached ? 'border-success bg-[#E2EDE5]/60 text-ink' : 'border-border bg-canvas/50 text-ink-muted'}`}>
                  <div className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className={`h-3.5 w-3.5 ${reached ? 'text-success' : 'opacity-30'}`} />
                    {stage.label}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {shipment && (shipment.tracking_number || shipment.carrier_name) ? (
          <div className="border-t border-border pt-3 text-xs space-y-1">
            <p><strong>Carrier:</strong> {shipment.carrier_name || 'Assigned'}</p>
            <p><strong>Tracking #:</strong> {shipment.tracking_number || 'Pending'}</p>
            {shipment.tracking_url && (
              <a href={shipment.tracking_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sage-dark underline">
                Track Package <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        ) : (
          <p className="text-xs text-ink-muted">Shipment tracking details have not been added yet.</p>
        )}
      </div>

      {/* Items & Snapshots */}
      <div className="rounded-lg border border-border bg-surface p-5 space-y-3">
        <h3 className="font-serif text-lg font-medium text-ink">Items</h3>
        <div className="divide-y divide-border">
          {items.map((it) => (
            <div key={it.id} className="flex justify-between py-2.5 text-xs">
              <div>
                <p className="font-medium text-ink">{it.product_name_snapshot}</p>
                <p className="text-ink-muted">{it.variant_title_snapshot} · SKU {it.sku_snapshot} · Qty {it.quantity}</p>
              </div>
              <span className="font-semibold tabular-nums">{formatCurrency(it.line_total)}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-border pt-3 text-xs space-y-1 tabular-nums">
          <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
          {Number(order.discount_total) > 0 && <div className="flex justify-between text-success"><span>Discount</span><span>−{formatCurrency(order.discount_total)}</span></div>}
          <div className="flex justify-between"><span>Shipping</span><span>{formatCurrency(order.shipping_total)}</span></div>
          <div className="flex justify-between"><span>Tax</span><span>{formatCurrency(order.tax_total)}</span></div>
          <div className="flex justify-between font-semibold text-sm pt-1"><span>Grand Total</span><span>{formatCurrency(order.grand_total)}</span></div>
        </div>
      </div>

      {history.length > 0 && (
        <div className="rounded-lg border border-border bg-surface p-5 space-y-2">
          <h3 className="font-serif text-lg font-medium text-ink">Status History</h3>
          <ul className="space-y-1.5 text-xs text-ink-muted">
            {history.map((h) => (
              <li key={h.id}>
                <strong className="text-ink">{h.new_status}</strong> · {formatDate(h.created_at, true)} {h.note ? `— ${h.note}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(payments.length > 0 || refunds.length > 0) && (
        <div className="rounded-lg border border-border bg-surface p-5 space-y-3">
          <h3 className="font-serif text-lg font-medium text-ink">Payment &amp; Refund History</h3>
          {payments.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border bg-canvas/40 p-3 text-xs">
              <div>
                <p className="font-medium text-ink uppercase">{p.method || p.provider} · {p.status}</p>
                <p className="font-mono text-[11px] text-ink-muted">Ref: {p.razorpay_payment_id || p.razorpay_order_id || '—'}</p>
              </div>
              <div className="text-right tabular-nums">
                <p className="font-semibold text-ink">{formatCurrency((p.amount_paise || 0) / 100)}</p>
                <p className="text-[11px] text-ink-muted">{formatDate(p.captured_at || p.created_at, true)}</p>
              </div>
            </div>
          ))}
          {refunds.map((rf) => (
            <div key={rf.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#DFC79F] bg-[#F5EBDC]/50 p-3 text-xs">
              <div>
                <p className="font-medium text-ink">Refund {rf.refund_number} · {rf.status}</p>
                <p className="text-[11px] text-ink-muted">{rf.reason}</p>
              </div>
              <span className="font-semibold tabular-nums">−{formatCurrency((rf.amount_paise || 0) / 100)}</span>
            </div>
          ))}
        </div>
      )}

      <InvoicePreviewModal
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        invoiceDetail={
          activeInvoice
            ? {
                invoice: { ...activeInvoice, orders: { order_number: order.order_number, payment_method_label: order.payment_method_label } },
                items: activeInvoice.invoice_items || [],
                taxBreakdowns: activeInvoice.invoice_tax_breakdowns || [],
                creditNotes: [],
              }
            : null
        }
      />
    </div>
  );
}

export function AccountReviewsPage() {
  usePageMetadata({ title: 'My Reviews' });
  const { user } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setReviews(await customerAccountService.listMyReviews(user.id));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <h2 className="font-serif text-2xl font-medium text-ink">My Reviews</h2>
      {loading ? (
        <p className="text-sm text-ink-muted">Loading reviews...</p>
      ) : reviews.length === 0 ? (
        <EmptyState title="No reviews submitted yet" description="You can review products you have received from delivered ZOVII orders." />
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div key={rev.id} className="rounded-lg border border-border bg-surface p-4 flex justify-between gap-4">
              <div className="space-y-1">
                <Link to={`/product/${rev.products?.slug}`} className="font-medium text-sm text-ink hover:underline">
                  {rev.products?.name || 'Product'}
                </Link>
                <div className="flex items-center gap-2">
                  <Badge tone="sage">{rev.rating} ★</Badge>
                  <Badge tone={rev.status === 'approved' ? 'success' : 'warning'}>{rev.status}</Badge>
                </div>
                <p className="text-xs font-medium text-ink">{rev.title}</p>
                <p className="text-xs text-ink-muted">{rev.body}</p>
              </div>
              <Button size="sm" variant="ghost" aria-label="Delete review" onClick={async () => { await customerAccountService.deleteMyReview(rev.id); load(); }}>
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
