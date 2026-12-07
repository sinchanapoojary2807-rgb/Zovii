import {
  getSignedAssetUrl,
  listPaginated,
  logAdminAction,
  removeStorageAsset,
  requireClient,
  unwrap,
  uploadStorageAsset,
} from './baseService';
import { CATEGORY_IMAGE_MIME_TYPES } from '../utils/validators';

export const brandService = {
  async list({ page = 1, pageSize = 20, search = '', status = '' } = {}) {
    const res = await listPaginated('brands', {
      page,
      pageSize,
      orderBy: 'sort_order',
      ascending: true,
      applyFilters: (q) => {
        let query = q;
        if (search) query = query.ilike('name', `%${search}%`);
        if (status === 'active') query = query.eq('is_active', true);
        if (status === 'inactive') query = query.eq('is_active', false);
        return query;
      },
    });
    res.items = await Promise.all(
      res.items.map(async (b) => ({
        ...b,
        logo_signed_url: b.logo_path ? await getSignedAssetUrl(b.logo_path) : b.logo_url || '',
      }))
    );
    return res;
  },
  async listAllActive() {
    const client = requireClient();
    const res = await client.from('brands').select('id, name, slug').eq('is_active', true).order('name');
    return unwrap(res);
  },
  async listAssociatedProducts(brandId) {
    const client = requireClient();
    return unwrap(await client.from('products').select('id, name, slug, status, sku_prefix').eq('brand_id', brandId).order('name').limit(50));
  },
  async create(payload, { logoFile = null } = {}) {
    const client = requireClient();
    const nextPayload = { ...payload };
    if (logoFile) {
      const uploaded = await uploadStorageAsset(logoFile, 'brands', CATEGORY_IMAGE_MIME_TYPES);
      nextPayload.logo_path = uploaded.path;
      nextPayload.logo_url = null;
    }
    const data = unwrap(await client.from('brands').insert(nextPayload).select().single());
    await logAdminAction('brand.create', 'brands', data.id, `Created brand ${data.name}`);
    return data;
  },
  async update(id, payload, { logoFile = null, removeLogo = false, previousLogoPath = null } = {}) {
    const client = requireClient();
    const nextPayload = { ...payload };
    let uploadedPath = null;
    if (logoFile) {
      const uploaded = await uploadStorageAsset(logoFile, 'brands', CATEGORY_IMAGE_MIME_TYPES);
      uploadedPath = uploaded.path;
      nextPayload.logo_path = uploaded.path;
      nextPayload.logo_url = null;
    } else if (removeLogo) {
      nextPayload.logo_path = null;
      nextPayload.logo_url = null;
    }
    const data = unwrap(await client.from('brands').update(nextPayload).eq('id', id).select().single());
    if (previousLogoPath && (uploadedPath || removeLogo) && previousLogoPath !== uploadedPath) {
      await removeStorageAsset(previousLogoPath).catch(() => {});
    }
    await logAdminAction('brand.update', 'brands', data.id, `Updated brand ${data.name}`);
    return data;
  },
  async remove(id, name) {
    const client = requireClient();
    unwrap(await client.from('brands').delete().eq('id', id));
    await logAdminAction('brand.delete', 'brands', id, `Deleted brand ${name || id}`);
  },
};
