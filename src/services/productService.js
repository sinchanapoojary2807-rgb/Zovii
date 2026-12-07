import {
  getSignedAssetUrl,
  listPaginated,
  logAdminAction,
  removeStorageAsset,
  requireClient,
  unwrap,
  uploadStorageAsset,
} from './baseService';
import { ALLOWED_IMAGE_MIME_TYPES, MAX_PRODUCT_IMAGE_BYTES } from '../utils/validators';

export const productService = {
  async list({ page = 1, pageSize = 15, search = '', categoryId = '', brandId = '', status = '', sort = 'newest' } = {}) {
    const orderConfig =
      sort === 'oldest'
        ? { orderBy: 'created_at', ascending: true }
        : sort === 'name_asc'
        ? { orderBy: 'name', ascending: true }
        : sort === 'name_desc'
        ? { orderBy: 'name', ascending: false }
        : { orderBy: 'created_at', ascending: false };

    return listPaginated('products', {
      select:
        '*, brands(id, name), category:categories!products_category_id_fkey(id, name), subcategory:categories!products_subcategory_id_fkey(id, name), product_variants(id, sku, mrp, selling_price, sale_price, is_active), product_images(id, storage_path, public_url, is_primary, sort_order)',
      page,
      pageSize,
      ...orderConfig,
      applyFilters: (q) => {
        let query = q;
        if (search) query = query.or(`name.ilike.%${search}%,slug.ilike.%${search}%,sku_prefix.ilike.%${search}%,product_code.ilike.%${search}%`);
        if (categoryId) query = query.eq('category_id', categoryId);
        if (brandId) query = query.eq('brand_id', brandId);
        if (status) query = query.eq('status', status);
        return query;
      },
    });
  },

  async listSimpleForPicker() {
    const client = requireClient();
    return unwrap(await client.from('products').select('id, name, sku_prefix, status').neq('status', 'archived').order('name').limit(250));
  },

  async listTaxCategories() {
    const client = requireClient();
    return unwrap(await client.from('tax_categories').select('id, name, code').eq('is_active', true).order('name'));
  },

  async getById(id) {
    const client = requireClient();
    const data = unwrap(
      await client
        .from('products')
        .select(
          '*, brands(id, name), category:categories!products_category_id_fkey(id, name), product_variants(*), product_images(*), product_attribute_values(*, attribute_definitions(name, code, input_type))'
        )
        .eq('id', id)
        .single()
    );
    if (data?.product_images?.length) {
      data.product_images = await Promise.all(
        data.product_images
          .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
          .map(async (img) => ({
            ...img,
            signed_url:
              img.public_url ||
              (img.storage_path && !img.storage_path.startsWith('local/') && !img.storage_path.startsWith('external/')
                ? await getSignedAssetUrl(img.storage_path)
                : ''),
          }))
      );
    }
    return data;
  },

  async create(payload) {
    const client = requireClient();
    const data = unwrap(await client.from('products').insert(payload).select().single());
    await logAdminAction('product.create', 'products', data.id, `Created product ${data.name}`);
    return data;
  },

  async update(id, payload) {
    const client = requireClient();
    const data = unwrap(await client.from('products').update(payload).eq('id', id).select().single());
    await logAdminAction('product.update', 'products', data.id, `Updated product ${data.name}`);
    return data;
  },

  async duplicate(id) {
    const client = requireClient();
    const src = await this.getById(id);
    const suffix = Date.now().toString(36).slice(-5);
    const clonePayload = {
      name: `${src.name} (Copy)`,
      slug: `${src.slug}-copy-${suffix}`,
      sku_prefix: src.sku_prefix ? `${src.sku_prefix}-${suffix.toUpperCase()}` : null,
      product_code: src.product_code ? `${src.product_code}-${suffix.toUpperCase()}` : null,
      short_description: src.short_description,
      description: src.description,
      brand_id: src.brand_id,
      category_id: src.category_id,
      subcategory_id: src.subcategory_id,
      tax_category_id: src.tax_category_id,
      status: 'draft',
      product_type: src.product_type,
      is_featured: false,
      is_new_arrival: false,
      is_bestseller: false,
      search_keywords: src.search_keywords || [],
      track_inventory: src.track_inventory ?? true,
      length_cm: src.length_cm,
      width_cm: src.width_cm,
      height_cm: src.height_cm,
      return_eligible: src.return_eligible ?? true,
      warranty_info: src.warranty_info,
      country_of_origin: src.country_of_origin,
      seo_title: src.seo_title,
      seo_description: src.seo_description,
    };
    const created = unwrap(await client.from('products').insert(clonePayload).select().single());

    if (src.product_variants?.length) {
      const variantsPayload = src.product_variants.map((v) => ({
        product_id: created.id,
        sku: `${v.sku}-${suffix.toUpperCase()}`,
        barcode: null,
        title: v.title,
        option_values: v.option_values || {},
        mrp: v.mrp,
        selling_price: v.selling_price,
        sale_price: v.sale_price,
        price_valid_from: v.price_valid_from,
        price_valid_until: v.price_valid_until,
        weight_grams: v.weight_grams,
        is_default: v.is_default,
        is_active: v.is_active,
      }));
      await client.from('product_variants').insert(variantsPayload);
    }

    await logAdminAction('product.duplicate', 'products', created.id, `Duplicated ${src.name} -> ${created.name}`);
    return created;
  },

  async archive(id, name) {
    const client = requireClient();
    const data = unwrap(
      await client
        .from('products')
        .update({ status: 'archived', archived_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single()
    );
    await logAdminAction('product.archive', 'products', id, `Archived product ${name || id}`);
    return data;
  },

  async removeSafe(id, name) {
    const client = requireClient();
    const { count } = await client.from('order_items').select('id', { count: 'exact', head: true }).eq('product_id', id);
    if ((count || 0) > 0) {
      throw new Error('Cannot delete product referenced in customer orders. Archive it instead.');
    }
    unwrap(await client.from('products').delete().eq('id', id));
    await logAdminAction('product.delete', 'products', id, `Deleted unused product ${name || id}`);
  },

  async bulkUpdateStatus(ids, status) {
    const client = requireClient();
    unwrap(await client.from('products').update({ status }).in('id', ids));
    await logAdminAction('product.bulk_status', 'products', ids.join(','), `Bulk updated ${ids.length} products to ${status}`);
  },

  async upsertVariant(variantPayload) {
    const client = requireClient();
    const op = variantPayload.id
      ? client.from('product_variants').update(variantPayload).eq('id', variantPayload.id).select().single()
      : client.from('product_variants').insert(variantPayload).select().single();
    const data = unwrap(await op);
    await logAdminAction(
      variantPayload.id ? 'variant.update' : 'variant.create',
      'product_variants',
      data.id,
      `Saved variant ${data.sku} (MRP: ${data.mrp}, Selling: ${data.selling_price})`
    );
    return data;
  },

  async setInitialVariantStock(variantId, quantity, reason = 'Opening stock on SKU creation') {
    const qty = Math.max(0, Math.floor(Number(quantity) || 0));
    if (!variantId || qty <= 0) return null;
    const client = requireClient();
    const { data: warehouses } = await client
      .from('warehouses')
      .select('id, code, is_default')
      .eq('is_active', true)
      .order('is_default', { ascending: false })
      .limit(1);
    const whId = warehouses?.[0]?.id;
    if (!whId) return null;
    return unwrap(
      await client.rpc('adjust_inventory_stock', {
        p_warehouse_id: whId,
        p_variant_id: variantId,
        p_movement_type: 'receipt',
        p_quantity_delta: qty,
        p_reason: reason,
        p_reference_type: 'opening_stock',
      })
    );
  },

  async addProductImageByUrl(productId, { url, altText = '', isPrimary = false, sortOrder = 0, variantId = null } = {}) {
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl || (!cleanUrl.startsWith('/') && !/^https?:\/\//i.test(cleanUrl))) {
      throw new Error('Enter a valid https:// URL or /images/... path.');
    }
    const client = requireClient();
    if (isPrimary) {
      await client.from('product_images').update({ is_primary: false }).eq('product_id', productId);
    }
    const pseudoStoragePath = cleanUrl.startsWith('/')
      ? `local/${cleanUrl.replace(/^\/+/, '')}`
      : `external/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const data = unwrap(
      await client
        .from('product_images')
        .insert({
          product_id: productId,
          variant_id: variantId || null,
          storage_path: pseudoStoragePath,
          public_url: cleanUrl,
          alt_text: altText,
          sort_order: sortOrder,
          is_primary: isPrimary,
        })
        .select()
        .single()
    );
    await logAdminAction('product_image.url_added', 'product_images', data.id, `Linked image URL for product ${productId}`);
    return { ...data, signed_url: cleanUrl };
  },

  async bulkInsertVariants(variantsPayload) {
    const client = requireClient();
    const data = unwrap(await client.from('product_variants').insert(variantsPayload).select());
    await logAdminAction('variant.bulk_create', 'product_variants', data.map((d) => d.id).join(','), `Generated ${data.length} variants`);
    return data;
  },

  async deleteVariant(variantId, sku) {
    const client = requireClient();
    unwrap(await client.from('product_variants').delete().eq('id', variantId));
    await logAdminAction('variant.delete', 'product_variants', variantId, `Deleted variant ${sku || variantId}`);
  },

  async uploadProductImage(productId, file, { altText = '', isPrimary = false, sortOrder = 0, variantId = null } = {}) {
    const client = requireClient();
    const uploaded = await uploadStorageAsset(file, `products/${productId}`, ALLOWED_IMAGE_MIME_TYPES, MAX_PRODUCT_IMAGE_BYTES);

    if (isPrimary) {
      await client.from('product_images').update({ is_primary: false }).eq('product_id', productId);
    }

    const data = unwrap(
      await client
        .from('product_images')
        .insert({
          product_id: productId,
          variant_id: variantId || null,
          storage_path: uploaded.path,
          alt_text: altText,
          sort_order: sortOrder,
          is_primary: isPrimary,
          mime_type: uploaded.mimeType,
          file_size_bytes: uploaded.fileSizeBytes,
        })
        .select()
        .single()
    );

    await logAdminAction('product_image.upload', 'product_images', data.id, `Uploaded image for product ${productId}`);
    return { ...data, signed_url: uploaded.signedUrl };
  },

  async replaceProductImage(image, file) {
    const client = requireClient();
    const uploaded = await uploadStorageAsset(file, `products/${image.product_id}`, ALLOWED_IMAGE_MIME_TYPES, MAX_PRODUCT_IMAGE_BYTES);
    const data = unwrap(
      await client
        .from('product_images')
        .update({
          storage_path: uploaded.path,
          public_url: null,
          mime_type: uploaded.mimeType,
          file_size_bytes: uploaded.fileSizeBytes,
        })
        .eq('id', image.id)
        .select()
        .single()
    );
    if (
      image.storage_path &&
      image.storage_path !== uploaded.path &&
      !image.storage_path.startsWith('local/') &&
      !image.storage_path.startsWith('external/')
    ) {
      await removeStorageAsset(image.storage_path).catch(() => {});
    }
    await logAdminAction('product_image.replace', 'product_images', image.id, `Replaced product image ${image.id}`);
    return { ...data, signed_url: uploaded.signedUrl };
  },

  async reorderProductImages(orderedImages) {
    const client = requireClient();
    await Promise.all(
      orderedImages.map((img, idx) => client.from('product_images').update({ sort_order: idx }).eq('id', img.id))
    );
  },

  async setPrimaryImage(productId, imageId) {
    const client = requireClient();
    await client.from('product_images').update({ is_primary: false }).eq('product_id', productId);
    unwrap(await client.from('product_images').update({ is_primary: true }).eq('id', imageId));
  },

  async updateImageMeta(imageId, payload) {
    const client = requireClient();
    return unwrap(await client.from('product_images').update(payload).eq('id', imageId).select().single());
  },

  async deleteProductImage(image) {
    const client = requireClient();
    unwrap(await client.from('product_images').delete().eq('id', image.id));
    if (image.storage_path && !image.storage_path.startsWith('local/') && !image.storage_path.startsWith('external/')) {
      await removeStorageAsset(image.storage_path).catch(() => {});
    }
    await logAdminAction('product_image.delete', 'product_images', image.id, `Removed product image ${image.id}`);
  },

  async saveProductAttributes(productId, entries) {
    const client = requireClient();
    if (!entries.length) return [];
    const rows = entries.map((e) => ({
      product_id: productId,
      attribute_id: e.attribute_id,
      custom_value: e.custom_value ?? '',
    }));
    return unwrap(
      await client.from('product_attribute_values').upsert(rows, { onConflict: 'product_id,attribute_id' }).select()
    );
  },
};
