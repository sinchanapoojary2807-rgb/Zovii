import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { customerAccountService } from '../../services/customerAccountService';
import { usePageMetadata } from '../../utils/seo';
import { Button } from '../../components/ui/Button';

export function OrderSuccessPage() {
  usePageMetadata({ title: 'Order Confirmed' });
  const { orderId } = useParams();
  const location = useLocation();
  const [orderInfo, setOrderInfo] = useState({
    orderNumber: location.state?.orderNumber || '',
    paymentId: location.state?.paymentId || '',
    paymentStatus: location.state?.paymentStatus || '',
  });

  useEffect(() => {
    let active = true;
    if (!orderId) return undefined;
    customerAccountService
      .getMyOrderDetail(orderId)
      .then((res) => {
        if (!active || !res?.order) return;
        const capturedTx = (res.payments || []).find((p) => p.status === 'captured') || res.payments?.[0];
        setOrderInfo((prev) => ({
          orderNumber: res.order.order_number || prev.orderNumber,
          paymentId: capturedTx?.razorpay_payment_id || prev.paymentId,
          paymentStatus: res.order.payment_status || prev.paymentStatus,
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [orderId]);

  const { orderNumber, paymentId, paymentStatus } = orderInfo;

  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-5">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E2EDE5] text-success">
        <CheckCircle2 className="h-8 w-8" />
      </div>
      <h1 className="font-serif text-3xl font-medium text-ink">
        {paymentStatus === 'authorized' ? 'Payment Authorized' : 'Thank You for Your Order'}
      </h1>
      <p className="text-sm text-ink-muted">
        {orderNumber ? `Order ${orderNumber} has been placed.` : 'Your order has been placed.'}{' '}
        {paymentId ? `Verified Payment ID: ${paymentId}. ` : ''}
        We have reserved your items and recorded your order timeline.
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Link to={`/account/orders/${orderId}`}>
          <Button>Track Order</Button>
        </Link>
        <Link to="/shop">
          <Button variant="secondary">Continue Shopping</Button>
        </Link>
      </div>
    </div>
  );
}
