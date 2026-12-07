import React from 'react';
import { Printer } from 'lucide-react';
import { Modal } from './ModalDrawer';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { formatCurrency, formatDate } from '../../utils/formatters';

/**
 * Shared Printable / Save-as-PDF GST Tax Invoice Modal
 * Used across both Customer Order Details and Admin GST & Orders consoles.
 */
export function InvoicePreviewModal({ open, onClose, invoiceDetail, onPrint }) {
  const inv = invoiceDetail?.invoice;
  const items = invoiceDetail?.items || [];
  const taxBreakdowns = invoiceDetail?.taxBreakdowns || [];
  const creditNotes = invoiceDetail?.creditNotes || [];

  const handlePrint = () => {
    if (onPrint) onPrint();
    else if (typeof window !== 'undefined') window.print();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={inv ? `Invoice ${inv.invoice_number}` : 'Tax Invoice'}
      width="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          {inv && (
            <Button onClick={handlePrint}>
              <Printer className="h-4 w-4" /> Print / Save PDF
            </Button>
          )}
        </>
      }
    >
      {!inv ? (
        <p className="text-sm text-ink-muted py-6 text-center">Loading invoice snapshot...</p>
      ) : (
        <div className="space-y-5 text-xs text-ink print:p-0">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
            <div>
              <h3 className="font-serif text-2xl font-medium text-ink">
                {inv.seller_legal_name_snapshot || 'ZOVII'}
              </h3>
              {inv.seller_address_snapshot && (
                <p className="text-ink-muted whitespace-pre-line mt-1 max-w-sm">
                  {inv.seller_address_snapshot}
                </p>
              )}
              <p className="text-ink-muted mt-1">
                {inv.seller_gstin_snapshot ? `GSTIN: ${inv.seller_gstin_snapshot}` : 'Seller GSTIN: Unregistered / Pending'}
                {inv.seller_state_snapshot ? ` · State: ${inv.seller_state_snapshot}` : ''}
              </p>
            </div>
            <div className="text-right space-y-1">
              <p className="font-mono text-sm font-semibold">{inv.invoice_number}</p>
              <Badge tone={inv.status === 'issued' ? 'success' : inv.status === 'credited' ? 'warning' : 'neutral'}>
                {inv.status}
              </Badge>
              {inv.issued_at && <p className="text-ink-muted">Issued: {formatDate(inv.issued_at, true)}</p>}
              {inv.orders?.order_number && <p className="text-ink-muted">Order: {inv.orders.order_number}</p>}
              <p className="text-ink-muted capitalize">Supply: {String(inv.supply_type || 'configurable').replace('_', ' ')}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-md border border-border bg-canvas/50 p-3.5">
            <div>
              <p className="font-semibold text-ink mb-1">Billed To</p>
              <p className="font-medium">{inv.billing_name_snapshot}</p>
              {inv.billing_address_snapshot?.address_line1 && (
                <p className="text-ink-muted">
                  {inv.billing_address_snapshot.address_line1}, {inv.billing_address_snapshot.city},{' '}
                  {inv.billing_address_snapshot.state} — {inv.billing_address_snapshot.pin_code}
                </p>
              )}
              {inv.customer_gstin_snapshot && (
                <p className="text-ink-muted mt-0.5">Customer GSTIN: {inv.customer_gstin_snapshot}</p>
              )}
            </div>
            <div className="sm:text-right space-y-0.5 tabular-nums">
              <p className="font-semibold text-ink mb-1">Payment Summary</p>
              <p>Amount Paid: {formatCurrency(inv.amount_paid || 0)}</p>
              <p>Amount Due: {formatCurrency(inv.amount_due || 0)}</p>
              {inv.orders?.payment_method_label && (
                <p className="text-ink-muted">Method: {inv.orders.payment_method_label}</p>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-muted/70 text-[11px] uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="p-2.5">Description</th>
                  <th className="p-2.5">HSN</th>
                  <th className="p-2.5 text-right">Qty</th>
                  <th className="p-2.5 text-right">Taxable</th>
                  <th className="p-2.5 text-right">GST %</th>
                  <th className="p-2.5 text-right">Tax</th>
                  <th className="p-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {items.map((it) => (
                  <tr key={it.id}>
                    <td className="p-2.5 font-medium text-ink">{it.description_snapshot}</td>
                    <td className="p-2.5 font-mono text-ink-muted">{it.hsn_code_snapshot || '—'}</td>
                    <td className="p-2.5 text-right">{it.quantity}</td>
                    <td className="p-2.5 text-right">{formatCurrency(it.taxable_value)}</td>
                    <td className="p-2.5 text-right">{Number(it.tax_rate_percent || 0)}%</td>
                    <td className="p-2.5 text-right">{formatCurrency(it.tax_amount)}</td>
                    <td className="p-2.5 text-right font-medium">{formatCurrency(it.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              {taxBreakdowns.length > 0 && (
                <div className="rounded border border-border p-3 space-y-1">
                  <p className="font-semibold text-ink">Tax Component Breakdown</p>
                  {taxBreakdowns.map((tb) => (
                    <div key={tb.id} className="flex justify-between text-ink-muted tabular-nums">
                      <span>{tb.tax_component}</span>
                      <span>{formatCurrency(tb.tax_amount)}</span>
                    </div>
                  ))}
                </div>
              )}
              {creditNotes.length > 0 && (
                <div className="rounded border border-[#DFC79F] bg-[#F5EBDC]/60 p-3 space-y-1">
                  <p className="font-semibold text-[#5B3D16]">Credit Notes</p>
                  {creditNotes.map((cn) => (
                    <div key={cn.id} className="flex justify-between tabular-nums text-[#5B3D16]">
                      <span>{cn.credit_note_number} ({cn.reason})</span>
                      <span>−{formatCurrency(cn.total_amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded border border-border bg-canvas/50 p-3.5 space-y-1 tabular-nums">
              <div className="flex justify-between text-ink-muted"><span>Taxable Subtotal</span><span>{formatCurrency(inv.taxable_subtotal)}</span></div>
              {Number(inv.discount_total) > 0 && (
                <div className="flex justify-between text-success"><span>Discount</span><span>−{formatCurrency(inv.discount_total)}</span></div>
              )}
              {Number(inv.cgst_total) > 0 && <div className="flex justify-between text-ink-muted"><span>CGST</span><span>{formatCurrency(inv.cgst_total)}</span></div>}
              {Number(inv.sgst_total) > 0 && <div className="flex justify-between text-ink-muted"><span>SGST</span><span>{formatCurrency(inv.sgst_total)}</span></div>}
              {Number(inv.igst_total) > 0 && <div className="flex justify-between text-ink-muted"><span>IGST</span><span>{formatCurrency(inv.igst_total)}</span></div>}
              <div className="flex justify-between text-ink-muted"><span>Shipping</span><span>{formatCurrency(inv.shipping_total || 0)}</span></div>
              {Number(inv.shipping_tax_total) > 0 && (
                <div className="flex justify-between text-ink-muted"><span>Shipping Tax</span><span>{formatCurrency(inv.shipping_tax_total)}</span></div>
              )}
              <div className="flex justify-between text-ink-muted"><span>Total Tax</span><span>{formatCurrency(inv.tax_total)}</span></div>
              <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold text-ink">
                <span>Grand Total</span>
                <span>{formatCurrency(inv.grand_total)}</span>
              </div>
            </div>
          </div>

          {inv.declaration_snapshot && (
            <p className="border-t border-border pt-3 text-[11px] text-ink-muted">
              {inv.declaration_snapshot}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
