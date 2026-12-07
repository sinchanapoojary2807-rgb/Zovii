import { logAdminAction, requireClient, unwrap } from './baseService';

export const settingsService = {
  async getAll() {
    const client = requireClient();
    const [webRes, appRes] = await Promise.all([
      client.from('website_settings').select('*').limit(1).maybeSingle(),
      client.from('app_settings').select('*').order('key'),
    ]);
    return {
      website: unwrap(webRes),
      appSettings: unwrap(appRes),
    };
  },
  async updateWebsiteSettings(id, payload) {
    const client = requireClient();
    const data = unwrap(
      id
        ? await client.from('website_settings').update(payload).eq('id', id).select().single()
        : await client.from('website_settings').insert(payload).select().single()
    );
    await logAdminAction('settings.website_update', 'website_settings', data.id, 'Updated website settings');
    return data;
  },
  async upsertAppSetting(payload) {
    const client = requireClient();
    const data = unwrap(
      await client.from('app_settings').upsert(payload, { onConflict: 'key' }).select().single()
    );
    await logAdminAction('settings.app_update', 'app_settings', data.key, `Updated setting key ${data.key}`);
    return data;
  },
};
