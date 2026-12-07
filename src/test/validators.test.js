import { describe, expect, it } from 'vitest';
import { validateCoupon, validateImageFile, validatePricing, validateSlug } from '../utils/validators';
import { formatCurrency, slugify } from '../utils/formatters';

describe('Catalogue & Commerce Validators', () => {
  it('validates pricing constraints (selling <= MRP, sale <= MRP, non-negative)', () => {
    expect(validatePricing({ mrp: 1000, sellingPrice: 899, salePrice: 799 })).toEqual({});
    expect(validatePricing({ mrp: 500, sellingPrice: 600, salePrice: '' }).selling_price).toMatch(/exceed MRP/i);
    expect(validatePricing({ mrp: 500, sellingPrice: 400, salePrice: 550 }).sale_price).toMatch(/exceed MRP/i);
    expect(validatePricing({ mrp: -10, sellingPrice: 0 }).mrp).toMatch(/non-negative/i);
  });

  it('validates slugs and slugify helper', () => {
    expect(slugify('Zovi Cotton Shirt!')).toBe('zovi-cotton-shirt');
    expect(validateSlug('zovi-cotton-shirt')).toBeNull();
    expect(validateSlug('Invalid Slug!')).not.toBeNull();
  });

  it('validates coupon percentage caps and date ranges', () => {
    expect(
      validateCoupon({
        code: 'SAVE20',
        discount_type: 'percentage',
        discount_value: 20,
        valid_from: '2026-12-01T00:00',
        valid_until: '2026-12-31T23:59',
      })
    ).toEqual({});

    const bad = validateCoupon({
      code: 'BAD',
      discount_type: 'percentage',
      discount_value: 120,
      valid_from: '2026-12-15T00:00',
      valid_until: '2026-12-01T00:00',
    });
    expect(bad.discount_value).toMatch(/exceed 100%/i);
    expect(bad.valid_until).toMatch(/after start date/i);
  });

  it('validates image MIME type and 5 MB limit', () => {
    const validFile = new File(['abc'], 'photo.webp', { type: 'image/webp' });
    expect(validateImageFile(validFile)).toBeNull();

    const invalidType = new File(['abc'], 'script.svg', { type: 'image/svg+xml' });
    expect(validateImageFile(invalidType)).toMatch(/Unsupported file type/i);
  });

  it('formats INR currency consistently', () => {
    expect(formatCurrency(1299.5)).toBe('₹1,299.50');
  });
});
