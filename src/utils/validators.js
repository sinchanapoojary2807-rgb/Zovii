export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
];

export const CATEGORY_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const CATEGORY_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];

export const MAX_IMAGE_FILE_BYTES = 5 * 1024 * 1024; // 5 MB (category assets)
export const MAX_PRODUCT_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB (high-res product photography)

export function validateImageFile(
  file,
  allowedTypes = ALLOWED_IMAGE_MIME_TYPES,
  maxBytes = MAX_IMAGE_FILE_BYTES
) {
  if (!file) return 'No file selected.';

  const mime = (file.type || '').toLowerCase();
  const ext = (file.name || '').split('.').pop()?.toLowerCase() || '';
  const isCategoryStrict = allowedTypes === CATEGORY_IMAGE_MIME_TYPES;

  // Handle browsers that occasionally report image/jpg or empty MIME for .jpg/.jpeg
  const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime;
  const typeValid = normalizedMime
    ? allowedTypes.includes(normalizedMime)
    : isCategoryStrict && CATEGORY_IMAGE_EXTENSIONS.includes(ext);

  if (!typeValid) {
    return isCategoryStrict
      ? 'Unsupported file type. Allowed formats: JPG, JPEG, PNG, and WEBP.'
      : 'Unsupported file type. Allowed formats: JPG, PNG, WebP, AVIF.';
  }

  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return `Image file exceeds the ${maxMb} MB maximum size limit.`;
  }

  return null;
}

export function validateCategoryImageFile(file) {
  return validateImageFile(file, CATEGORY_IMAGE_MIME_TYPES, MAX_IMAGE_FILE_BYTES);
}

export function validateProductImageFile(file) {
  return validateImageFile(file, ALLOWED_IMAGE_MIME_TYPES, MAX_PRODUCT_IMAGE_BYTES);
}

export function validatePricing({ mrp, sellingPrice, salePrice }) {
  const errors = {};
  const m = Number(mrp);
  const sp = Number(sellingPrice);
  const sale = salePrice !== '' && salePrice !== null && salePrice !== undefined ? Number(salePrice) : null;

  if (Number.isNaN(m) || m < 0) errors.mrp = 'MRP must be a non-negative number.';
  if (Number.isNaN(sp) || sp < 0) errors.selling_price = 'Selling price must be non-negative.';
  if (!errors.mrp && !errors.selling_price && sp > m) {
    errors.selling_price = 'Selling price cannot exceed MRP.';
  }
  if (sale !== null) {
    if (Number.isNaN(sale) || sale < 0) {
      errors.sale_price = 'Sale price must be non-negative.';
    } else if (!errors.mrp && sale > m) {
      errors.sale_price = 'Sale price cannot exceed MRP.';
    }
  }
  return errors;
}

export function validateSlug(slug) {
  if (!slug || !String(slug).trim()) return 'Slug is required.';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return 'Slug may contain only lowercase letters, numbers, and hyphens.';
  }
  return null;
}

export function validateRequired(value, label = 'Field') {
  if (value === null || value === undefined || String(value).trim() === '') {
    return `${label} is required.`;
  }
  return null;
}

export function validateCoupon({ code, discount_type, discount_value, valid_from, valid_until }) {
  const errors = {};
  if (!code || !String(code).trim()) errors.code = 'Coupon code is required.';
  const val = Number(discount_value);
  if (Number.isNaN(val) || val < 0) {
    errors.discount_value = 'Discount value must be non-negative.';
  } else if (discount_type === 'percentage' && val > 100) {
    errors.discount_value = 'Percentage discount cannot exceed 100%.';
  }
  if (valid_from && valid_until && new Date(valid_until) < new Date(valid_from)) {
    errors.valid_until = 'End date must be on or after start date.';
  }
  return errors;
}

export function validateIndianPin(pin) {
  const clean = String(pin || '').trim();
  if (!/^[1-9][0-9]{5}$/.test(clean)) {
    return 'Enter a valid 6-digit Indian PIN code.';
  }
  return null;
}

export function validateIndianPhone(phone) {
  const clean = String(phone || '').replace(/[\s-]/g, '');
  if (!/^(\+91)?[6-9]\d{9}$/.test(clean)) {
    return 'Enter a valid 10-digit Indian mobile number.';
  }
  return null;
}

export function validateGstin(gstin) {
  const clean = String(gstin || '').trim().toUpperCase();
  if (!clean) return null;
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(clean)) {
    return 'Enter a valid 15-character Indian GSTIN (e.g., 29ABCDE1234F1Z5).';
  }
  return null;
}

export function validateHsn(hsn) {
  const clean = String(hsn || '').trim();
  if (!clean) return null;
  if (!/^\d{4}(\d{2})?(\d{2})?$/.test(clean)) {
    return 'HSN code must be 4, 6, or 8 numeric digits.';
  }
  return null;
}
