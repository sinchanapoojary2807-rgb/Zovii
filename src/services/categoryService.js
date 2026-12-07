import {
  getSignedAssetUrl,
  logAdminAction,
  removeStorageAsset,
  requireClient,
  unwrap,
  uploadStorageAsset,
} from './baseService';
import { CATEGORY_IMAGE_MIME_TYPES } from '../utils/validators';

export const categoryService = {
  async listAll() {
    const client = requireClient();
    const res = await client
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });
    const items = unwrap(res);
    return Promise.all(
      items.map(async (cat) => ({
        ...cat,
        image_signed_url: cat.image_path ? await getSignedAssetUrl(cat.image_path) : cat.image_url || '',
      }))
    );
  },

  async create(payload, { imageFile = null } = {}) {
    const client = requireClient();
    let uploadedPath = null;
    const nextPayload = { ...payload };

    if (imageFile) {
      const uploaded = await uploadStorageAsset(imageFile, 'categories', CATEGORY_IMAGE_MIME_TYPES);
      uploadedPath = uploaded.path;
      nextPayload.image_path = uploaded.path;
      nextPayload.image_url = null;
    }

    try {
      const data = unwrap(await client.from('categories').insert(nextPayload).select().single());
      await logAdminAction('category.create', 'categories', data.id, `Created category ${data.name}`);
      return data;
    } catch (err) {
      if (uploadedPath) {
        await removeStorageAsset(uploadedPath).catch(() => {});
      }
      throw err;
    }
  },

  async update(id, payload, { imageFile = null, removeImage = false, previousImagePath = null } = {}) {
    const client = requireClient();
    let uploadedPath = null;
    const nextPayload = { ...payload };

    if (imageFile) {
      const uploaded = await uploadStorageAsset(imageFile, 'categories', CATEGORY_IMAGE_MIME_TYPES);
      uploadedPath = uploaded.path;
      nextPayload.image_path = uploaded.path;
      nextPayload.image_url = null;
    } else if (removeImage) {
      nextPayload.image_path = null;
      nextPayload.image_url = null;
    }

    try {
      const data = unwrap(await client.from('categories').update(nextPayload).eq('id', id).select().single());
      await logAdminAction('category.update', 'categories', data.id, `Updated category ${data.name}`);

      // Clean up replaced or removed storage object safely after DB update succeeds
      if (previousImagePath && (uploadedPath || removeImage) && previousImagePath !== uploadedPath) {
        await removeStorageAsset(previousImagePath).catch(() => {});
      }

      return data;
    } catch (err) {
      if (uploadedPath) {
        await removeStorageAsset(uploadedPath).catch(() => {});
      }
      throw err;
    }
  },

  async remove(id, name, imagePath = null) {
    const client = requireClient();
    unwrap(await client.from('categories').delete().eq('id', id));
    if (imagePath) {
      await removeStorageAsset(imagePath).catch(() => {});
    }
    await logAdminAction('category.delete', 'categories', id, `Deleted category ${name || id}`);
  },

  async listAttributes(categoryId = null) {
    const client = requireClient();
    let q = client.from('attribute_definitions').select('*').order('sort_order');
    if (categoryId) {
      q = q.or(`category_id.eq.${categoryId},category_id.is.null`);
    }
    return unwrap(await q);
  },

  async createAttribute(payload) {
    const client = requireClient();
    const data = unwrap(await client.from('attribute_definitions').insert(payload).select().single());
    await logAdminAction('attribute.create', 'attribute_definitions', data.id, `Created attribute ${data.name}`);
    return data;
  },

  async deleteAttribute(id) {
    const client = requireClient();
    unwrap(await client.from('attribute_definitions').delete().eq('id', id));
  },
};
