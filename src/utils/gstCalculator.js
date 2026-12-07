/**
 * Precision Integer-Paise Indian GST Calculation Engine.
 * Zero floating-point monetary arithmetic: all amounts operate in integer paise (1 INR = 100 paise)
 * using consistent half-up rounding, matching server PostgreSQL rules.
 */

export function toPaise(amountInr) {
  const num = Number(amountInr || 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function fromPaise(paise) {
  return Number((Math.round(Number(paise || 0)) / 100).toFixed(2));
}

export function roundHalfUp(value) {
  return Math.round(Number(value || 0) + Number.EPSILON);
}

export function isTaxRateEffectiveOnDate(taxRate, date = new Date()) {
  if (!taxRate || !taxRate.is_active || !taxRate.is_verified_by_tax_advisor) return false;
  const isoDay = new Date(date).toISOString().slice(0, 10);
  if (taxRate.effective_from && isoDay < String(taxRate.effective_from).slice(0, 10)) return false;
  if (taxRate.effective_until && isoDay > String(taxRate.effective_until).slice(0, 10)) return false;
  return true;
}

export function resolveSupplyType({ registeredState = '', placeOfSupplyState = '', placeOfSupplyMode = 'configurable' } = {}) {
  if (placeOfSupplyMode === 'exempt') return 'exempt';
  if (placeOfSupplyMode === 'zero_rated') return 'zero_rated';
  const seller = String(registeredState || '').trim().toLowerCase();
  const buyer = String(placeOfSupplyState || '').trim().toLowerCase();
  if (!seller || !buyer) return 'configurable';
  return seller === buyer ? 'intra_state' : 'inter_state';
}

export function splitTaxComponentsPaise({ taxPaise, supplyType, cgstPercent = 0, sgstPercent = 0 }) {
  if (taxPaise <= 0 || supplyType === 'exempt' || supplyType === 'zero_rated') {
    return { cgstPaise: 0, sgstPaise: 0, igstPaise: 0 };
  }
  if (supplyType === 'intra_state') {
    const sumIntra = Number(cgstPercent || 0) + Number(sgstPercent || 0);
    const cgstPaise =
      sumIntra > 0
        ? roundHalfUp((taxPaise * Number(cgstPercent || 0)) / sumIntra)
        : roundHalfUp(taxPaise / 2);
    const sgstPaise = taxPaise - cgstPaise;
    return { cgstPaise, sgstPaise, igstPaise: 0 };
  }
  if (supplyType === 'inter_state') {
    return { cgstPaise: 0, sgstPaise: 0, igstPaise: taxPaise };
  }
  return { cgstPaise: 0, sgstPaise: 0, igstPaise: 0 };
}

/**
 * Calculates full line-level and cart-level GST totals using integer paise.
 */
export function calculateCartGstBreakdown({
  lines = [],
  orderDiscountInr = 0,
  shippingChargeInr = 0,
  shippingTaxRule = { isTaxable: false, ratePercent: 0, cgstPercent: 0, sgstPercent: 0 },
  taxConfig = { prices_include_tax: true, registered_state: '', place_of_supply_mode: 'configurable' },
  placeOfSupplyState = '',
  asOfDate = new Date(),
} = {}) {
  const lineGrosses = lines.map((line) => toPaise(line.unitPrice) * Math.max(1, Number(line.quantity || 1)));
  const subtotalPaise = lineGrosses.reduce((acc, val) => acc + val, 0);
  const discountTotalPaise = Math.min(subtotalPaise, Math.max(0, toPaise(orderDiscountInr)));
  const supplyType = resolveSupplyType({
    registeredState: taxConfig?.registered_state,
    placeOfSupplyState,
    placeOfSupplyMode: taxConfig?.place_of_supply_mode,
  });

  let remainingDiscount = discountTotalPaise;
  let taxableSubtotalPaise = 0;
  let cgstTotalPaise = 0;
  let sgstTotalPaise = 0;
  let igstTotalPaise = 0;
  let taxTotalPaise = 0;
  let exclusiveAddedTaxPaise = 0;
  let maxCartRate = 0;

  const calculatedLines = lines.map((line, idx) => {
    const grossPaise = lineGrosses[idx];
    let lineDiscountPaise = 0;
    if (subtotalPaise > 0 && discountTotalPaise > 0) {
      if (idx === lines.length - 1) {
        lineDiscountPaise = Math.min(grossPaise, remainingDiscount);
      } else {
        lineDiscountPaise = roundHalfUp((discountTotalPaise * grossPaise) / subtotalPaise);
        remainingDiscount -= lineDiscountPaise;
      }
    }

    const netPaise = Math.max(0, grossPaise - lineDiscountPaise);
    const rateValid = isTaxRateEffectiveOnDate(line.taxRate, asOfDate);
    const ratePercent = rateValid ? Number(line.taxRate.rate_percent || 0) : 0;
    if (rateValid && ratePercent > maxCartRate) maxCartRate = ratePercent;

    const inclusive =
      line.taxInclusionOverride === 'inclusive'
        ? true
        : line.taxInclusionOverride === 'exclusive'
          ? false
          : Boolean(taxConfig?.prices_include_tax ?? true);

    let taxablePaise = netPaise;
    let taxPaise = 0;
    if (rateValid && ratePercent > 0 && supplyType !== 'exempt' && supplyType !== 'zero_rated') {
      if (inclusive) {
        taxablePaise = roundHalfUp((netPaise * 100) / (100 + ratePercent));
        taxPaise = netPaise - taxablePaise;
      } else {
        taxablePaise = netPaise;
        taxPaise = roundHalfUp((netPaise * ratePercent) / 100);
        exclusiveAddedTaxPaise += taxPaise;
      }
    }

    const split = splitTaxComponentsPaise({
      taxPaise,
      supplyType,
      cgstPercent: line.taxRate?.cgst_percent,
      sgstPercent: line.taxRate?.sgst_percent,
    });

    taxableSubtotalPaise += taxablePaise;
    taxTotalPaise += taxPaise;
    cgstTotalPaise += split.cgstPaise;
    sgstTotalPaise += split.sgstPaise;
    igstTotalPaise += split.igstPaise;

    return {
      ...line,
      hsnCode: line.hsnCode || line.taxRate?.hsn_code || '',
      grossPaise,
      discountPaise: lineDiscountPaise,
      taxablePaise,
      taxPaise,
      cgstPaise: split.cgstPaise,
      sgstPaise: split.sgstPaise,
      igstPaise: split.igstPaise,
      ratePercent,
      priceIncludesTax: inclusive,
      lineTotalPaise: netPaise + (inclusive ? 0 : taxPaise),
    };
  });

  const shippingPaise = Math.max(0, toPaise(shippingChargeInr));
  let shippingTaxPaise = 0;
  if (shippingTaxRule?.isTaxable && shippingPaise > 0 && supplyType !== 'exempt' && supplyType !== 'zero_rated') {
    const shipRatePct =
      shippingTaxRule.mode === 'highest_cart_rate' ? maxCartRate : Number(shippingTaxRule.ratePercent || 0);
    if (shipRatePct > 0) {
      shippingTaxPaise = roundHalfUp((shippingPaise * shipRatePct) / 100);
      const shipSplit = splitTaxComponentsPaise({
        taxPaise: shippingTaxPaise,
        supplyType,
        cgstPercent: shippingTaxRule.cgstPercent,
        sgstPercent: shippingTaxRule.sgstPercent,
      });
      taxTotalPaise += shippingTaxPaise;
      exclusiveAddedTaxPaise += shippingTaxPaise;
      cgstTotalPaise += shipSplit.cgstPaise;
      sgstTotalPaise += shipSplit.sgstPaise;
      igstTotalPaise += shipSplit.igstPaise;
    }
  }

  const grandTotalPaise = Math.max(0, subtotalPaise - discountTotalPaise + shippingPaise + exclusiveAddedTaxPaise);

  return {
    supplyType,
    subtotalPaise,
    discountTotalPaise,
    taxableSubtotalPaise,
    shippingPaise,
    shippingTaxPaise,
    cgstTotalPaise,
    sgstTotalPaise,
    igstTotalPaise,
    taxTotalPaise,
    grandTotalPaise,
    subtotal: fromPaise(subtotalPaise),
    discountTotal: fromPaise(discountTotalPaise),
    taxableSubtotal: fromPaise(taxableSubtotalPaise),
    shippingTotal: fromPaise(shippingPaise),
    shippingTaxTotal: fromPaise(shippingTaxPaise),
    cgstTotal: fromPaise(cgstTotalPaise),
    sgstTotal: fromPaise(sgstTotalPaise),
    igstTotal: fromPaise(igstTotalPaise),
    taxTotal: fromPaise(taxTotalPaise),
    grandTotal: fromPaise(grandTotalPaise),
    lines: calculatedLines,
  };
}

/**
 * Calculates proportional taxable + GST credit note values for partial or full refunds.
 */
export function calculateRefundTaxBreakdown({ invoiceGrandTotal, invoiceTaxTotal, refundAmountInr }) {
  const grandPaise = Math.max(0, toPaise(invoiceGrandTotal));
  const taxPaise = Math.max(0, toPaise(invoiceTaxTotal));
  const refundPaise = Math.min(grandPaise, Math.max(0, toPaise(refundAmountInr)));
  if (grandPaise === 0 || refundPaise === 0) {
    return { taxableAmount: 0, taxAmount: 0, totalAmount: 0 };
  }
  const refundTaxPaise = roundHalfUp((taxPaise * refundPaise) / grandPaise);
  const refundTaxablePaise = refundPaise - refundTaxPaise;
  return {
    taxableAmount: fromPaise(refundTaxablePaise),
    taxAmount: fromPaise(refundTaxPaise),
    totalAmount: fromPaise(refundPaise),
  };
}
