import { getSignedAssetUrl, logAdminAction, removeStorageAsset, requireClient, unwrap, uploadStorageAsset } from './baseService';

export const bannerService = {
  async list() {
    const client = requireClient();
    const items = unwrap(await client.from('banners').select('*').order('sort_order').order('created_at', { ascending: false }));
    return Promise.all(
      items.map(async (b) => ({
        ...b,
        desktop_signed_url: b.desktop_image_path ? await getSignedAssetUrl(b.desktop_image_path) : b.desktop_image_url,
        mobile_signed_url: b.mobile_image_path ? await getSignedAssetUrl(b.mobile_image_path) : b.mobile_image_url,
      }))
    );
  },
  async save(payload, desktopFile = null, mobileFile = null) {
    const client = requireClient();
    let patch = { ...payload };
    if (desktopFile) {
      const uploaded = await uploadStorageAsset(desktopFile, 'banners');
      patch.desktop_image_path = uploaded.path;
    }
    if (mobileFile) {
      const uploadedMobile = await uploadStorageAsset(mobileFile, 'banners/mobile');
      patch.mobile_image_path = uploadedMobile.path;
    }
    const op = patch.id
      ? client.from('banners').update(patch).eq('id', patch.id).select().single()
      : client.from('banners').insert(patch).select().single();
    const data = unwrap(await op);
    await logAdminAction(patch.id ? 'banner.update' : 'banner.create', 'banners', data.id, `Saved banner ${data.title}`);
    return data;
  },
  async remove(banner) {
    const client = requireClient();
    unwrap(await client.from('banners').delete().eq('id', banner.id));
    if (banner.desktop_image_path) await removeStorageAsset(banner.desktop_image_path).catch(() => {});
    if (banner.mobile_image_path) await removeStorageAsset(banner.mobile_image_path).catch(() => {});
    await logAdminAction('banner.delete', 'banners', banner.id, `Deleted banner ${banner.title}`);
  },
};
