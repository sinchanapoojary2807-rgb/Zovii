import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { sendTransactionalEmail } from '../_shared/emailSender.ts';
import { getRazorpayConfig, razorpayApiRequest } from '../_shared/razorpayClient.ts';
import { requireAdminPermission } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed' }, 405);
  }

  try {
    const { admin, user } = await requireAdminPermission(req, 'payments.refund');
    const { keyId, keySecret } = getRazorpayConfig();
    if (!keyId || !keySecret) {
      return jsonResponse(req, { error: 'Razorpay gateway keys are not configured on Supabase Edge Functions yet.' }, 503);
    }

    const body = await req.json().catch(() => ({}));
    const paymentTransactionId = body.paymentTransactionId;
    const amountPaise = Number(body.amountPaise);
    const reason = String(body.reason || '').trim();
    const speed = body.speed === 'optimum' ? 'optimum' : 'normal';
    const issueCreditNote = Boolean(body.issueCreditNote);

    if (!paymentTransactionId || !Number.isInteger(amountPaise) || amountPaise <= 0) {
      return jsonResponse(req, { error: 'Valid paymentTransactionId and positive integer amountPaise are required.' }, 400);
    }

    const { data: tx, error: txErr } = await admin
      .from('payment_transactions')
      .select('*, orders(id, order_number, customer_email_snapshot, customer_name_snapshot)')
      .eq('id', paymentTransactionId)
      .maybeSingle();

    if (txErr || !tx || !tx.razorpay_payment_id) {
      return jsonResponse(req, { error: 'Gateway payment transaction not found.' }, 404);
    }
    if (!['captured', 'partially_refunded'].includes(tx.status)) {
      return jsonResponse(req, { error: `Cannot refund a transaction in status "${tx.status}".` }, 400);
    }

    // Call Razorpay Refunds API
    const rzpRefund = await razorpayApiRequest<{ id: string; status: string; amount: number }>(
      `/payments/${encodeURIComponent(tx.razorpay_payment_id)}/refund`,
      {
        method: 'POST',
        keyId,
        keySecret,
        body: {
          amount: amountPaise,
          speed,
          notes: {
            zovii_order_id: tx.order_id,
            reason: reason || 'Admin initiated refund',
          },
        },
      }
    );

    const mappedStatus = rzpRefund.status === 'processed' ? 'processed' : rzpRefund.status === 'failed' ? 'failed' : 'pending';
    const { data: recRes, error: recErr } = await admin.rpc('record_payment_refund', {
      p_payment_transaction_id: tx.id,
      p_razorpay_refund_id: rzpRefund.id,
      p_amount_paise: Number(rzpRefund.amount || amountPaise),
      p_reason: reason || 'Admin initiated refund',
      p_status: mappedStatus,
      p_actor_id: user.id,
    });

    if (recErr) {
      return jsonResponse(req, { error: recErr.message }, 400);
    }

    if (issueCreditNote) {
      const { data: inv } = await admin
        .from('invoices')
        .select('id, grand_total, taxable_subtotal, tax_total')
        .eq('order_id', tx.order_id)
        .eq('status', 'issued')
        .maybeSingle();
      if (inv) {
        const refundInr = Number(rzpRefund.amount || amountPaise) / 100;
        const ratio = inv.grand_total > 0 ? Math.min(1, refundInr / Number(inv.grand_total)) : 1;
        const cnTax = Number((Number(inv.tax_total || 0) * ratio).toFixed(2));
        const cnTaxable = Number((refundInr - cnTax).toFixed(2));
        const { data: cnRes } = await admin.rpc('issue_invoice_credit_note', {
          p_invoice_id: inv.id,
          p_reason: reason || 'Payment refund credit note',
          p_taxable_amount: cnTaxable,
          p_tax_amount: cnTax,
          p_total_amount: refundInr,
          p_actor_id: user.id,
        });
        if (cnRes?.credit_note_id && recRes?.refund_id) {
          await admin.from('payment_refunds').update({ credit_note_id: cnRes.credit_note_id }).eq('id', recRes.refund_id);
        }
      }
    }

    await admin.from('admin_activity_logs').insert({
      actor_user_id: user.id,
      actor_email: user.email || '',
      action: 'payment.refund_initiated',
      entity_type: 'orders',
      entity_id: tx.order_id,
      summary: `Initiated Razorpay refund ${rzpRefund.id} (${mappedStatus}) for ₹${(amountPaise / 100).toFixed(2)}`,
      metadata: { razorpay_refund_id: rzpRefund.id, amount_paise: amountPaise, reason },
    });

    const ord = tx.orders as { order_number?: string; customer_email_snapshot?: string; customer_name_snapshot?: string } | null;
    if (ord?.customer_email_snapshot) {
      await sendTransactionalEmail(admin, {
        templateCode: 'refund_initiated',
        to: ord.customer_email_snapshot,
        subject: `ZOVII Refund Update — ${ord.order_number || ''}`,
        html: `<p>Hi ${ord.customer_name_snapshot || 'Customer'},</p><p>A refund of ₹${(amountPaise / 100).toFixed(2)} has been ${mappedStatus} for order <strong>${ord.order_number || ''}</strong> (Refund ID: ${rzpRefund.id}).</p>`,
        entityType: 'orders',
        entityId: tx.order_id,
      });
    }

    return jsonResponse(req, {
      success: true,
      razorpayRefundId: rzpRefund.id,
      status: mappedStatus,
      refundId: recRes?.refund_id,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Refund failed';
    const status = msg.startsWith('Forbidden') ? 403 : msg.includes('Authentication') ? 401 : 400;
    return jsonResponse(req, { error: msg }, status);
  }
});
