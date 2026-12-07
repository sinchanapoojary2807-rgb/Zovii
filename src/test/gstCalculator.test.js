import { describe, expect, it } from 'vitest';
import {
  calculateCartGstBreakdown,
  calculateRefundTaxBreakdown,
  fromPaise,
  isTaxRateEffectiveOnDate,
  toPaise,
} from '../utils/gstCalculator';

const makeRate = (pct, overrides = {}) => ({
  rate_percent: pct,
  cgst_percent: pct / 2,
  sgst_percent: pct / 2,
  igst_percent: pct,
  is_active: true,
  is_verified_by_tax_advisor: true,
  effective_from: '2026-01-01',
  effective_until: null,
  hsn_code: '6205',
  ...overrides,
});

describe('Indian GST Calculation Engine (Integer Paise)', () => {
  it('supports configurable 0%, 5%, 12%, 18%, 28% rates in GST-exclusive mode (intra-state CGST+SGST)', () => {
    for (const slab of [0, 5, 12, 18, 28]) {
      const res = calculateCartGstBreakdown({
        lines: [{ unitPrice: 1000, quantity: 1, taxRate: makeRate(slab) }],
        taxConfig: { prices_include_tax: false, registered_state: 'Karnataka', place_of_supply_mode: 'configurable' },
        placeOfSupplyState: 'Karnataka',
        asOfDate: new Date('2026-12-07'),
      });
      expect(res.supplyType).toBe('intra_state');
      expect(res.taxableSubtotal).toBe(1000);
      expect(res.taxTotal).toBe(slab * 10);
      expect(res.cgstTotal).toBe((slab * 10) / 2);
      expect(res.sgstTotal).toBe((slab * 10) / 2);
      expect(res.igstTotal).toBe(0);
      expect(res.grandTotal).toBe(1000 + slab * 10);
    }
  });

  it('derives taxable base and IGST accurately in GST-inclusive inter-state mode without floating-point drift', () => {
    const res = calculateCartGstBreakdown({
      lines: [{ unitPrice: 1899, quantity: 1, taxRate: makeRate(12, { hsn_code: '6203' }) }],
      taxConfig: { prices_include_tax: true, registered_state: 'Karnataka', place_of_supply_mode: 'configurable' },
      placeOfSupplyState: 'Maharashtra',
      asOfDate: new Date('2026-12-07'),
    });

    // 189900 * 100 / 112 = 169553.57 -> 169554 paise (₹1695.54 taxable + ₹203.46 IGST = ₹1899.00)
    expect(res.supplyType).toBe('inter_state');
    expect(res.taxableSubtotal).toBe(1695.54);
    expect(res.igstTotal).toBe(203.46);
    expect(res.cgstTotal).toBe(0);
    expect(res.sgstTotal).toBe(0);
    expect(res.grandTotal).toBe(1899);
    expect(res.grandTotalPaise).toBe(189900);
    expect(res.lines[0].hsnCode).toBe('6203');
  });

  it('allocates coupon discounts pro-rata across multiple order lines and computes shipping tax only when configured', () => {
    const res = calculateCartGstBreakdown({
      lines: [
        { unitPrice: 1000, quantity: 1, taxRate: makeRate(5) },
        { unitPrice: 2000, quantity: 1, taxRate: makeRate(18) },
      ],
      orderDiscountInr: 300, // 10% across ₹3000 -> ₹100 on line 1, ₹200 on line 2
      shippingChargeInr: 100,
      shippingTaxRule: { isTaxable: true, mode: 'fixed_rate', ratePercent: 18, cgstPercent: 9, sgstPercent: 9 },
      taxConfig: { prices_include_tax: false, registered_state: 'Karnataka', place_of_supply_mode: 'configurable' },
      placeOfSupplyState: 'Karnataka',
      asOfDate: new Date('2026-12-07'),
    });

    expect(res.discountTotal).toBe(300);
    expect(res.lines[0].discountPaise).toBe(10000);
    expect(res.lines[1].discountPaise).toBe(20000);
    // Net line 1 = 900 * 5% = 45; Net line 2 = 1800 * 18% = 324; Shipping = 100 * 18% = 18 -> Total tax = 387
    expect(res.shippingTaxTotal).toBe(18);
    expect(res.taxTotal).toBe(387);
    expect(res.grandTotal).toBe(2700 + 100 + 387);
  });

  it('treats unverified, inactive, or expired tax rates as zero tax and supports exempt/zero-rated modes', () => {
    expect(isTaxRateEffectiveOnDate(makeRate(18, { is_verified_by_tax_advisor: false }), new Date('2026-12-07'))).toBe(false);
    expect(isTaxRateEffectiveOnDate(makeRate(18, { effective_until: '2026-11-30' }), new Date('2026-12-07'))).toBe(false);

    const exemptRes = calculateCartGstBreakdown({
      lines: [{ unitPrice: 500, quantity: 2, taxRate: makeRate(18) }],
      taxConfig: { prices_include_tax: false, registered_state: 'Karnataka', place_of_supply_mode: 'exempt' },
      placeOfSupplyState: 'Karnataka',
      asOfDate: new Date('2026-12-07'),
    });
    expect(exemptRes.taxTotal).toBe(0);
    expect(exemptRes.grandTotal).toBe(1000);
  });

  it('calculates proportional taxable and GST splits for partial and full refunds cleanly', () => {
    const partial = calculateRefundTaxBreakdown({ invoiceGrandTotal: 1180, invoiceTaxTotal: 180, refundAmountInr: 590 });
    expect(partial.taxableAmount).toBe(500);
    expect(partial.taxAmount).toBe(90);
    expect(partial.totalAmount).toBe(590);

    const full = calculateRefundTaxBreakdown({ invoiceGrandTotal: 1180, invoiceTaxTotal: 180, refundAmountInr: 1180 });
    expect(full.taxableAmount).toBe(1000);
    expect(full.taxAmount).toBe(180);
    expect(fromPaise(toPaise(1899.99))).toBe(1899.99);
  });
});
