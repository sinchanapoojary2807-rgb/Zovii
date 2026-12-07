import React, { useCallback, useEffect, useState } from 'react';
import { settingsService } from '../../services/settingsService';
import { paymentService } from '../../services/paymentService';
import { useToast } from '../../app/providers/ToastProvider';
import { usePermissions } from '../../hooks/usePermissions';
import { PERMISSIONS } from '../../lib/permissions';
import { validateGstin } from '../../utils/validators';
import { formatDate } from '../../utils/formatters';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ErrorState } from '../../components/feedback/States';
import { Checkbox, FormField, Input, Select, Textarea } from '../../components/forms/FormControls';

export function SettingsPage() {
  const { addToast } = useToast();
  const { can } = usePermissions();
  const canManage = can(PERMISSIONS.SETTINGS_MANAGE);

  const [websiteId, setWebsiteId] = useState(null);
  const [form, setForm] = useState({
    store_name: 'ZOVII',
    tagline: 'Shop Happy, Live Happy.',
    logo_url: '',
    favicon_url: '',
    support_email: '',
    support_phone: '',
    business_address: '',
    registered_state: '',
    registered_pin_code: '',
    gstin: '',
    website_url: '',
    currency_code: 'INR',
    currency_symbol: '₹',
    country_code: 'IN',
    timezone: 'Asia/Kolkata',
    date_format: 'DD MMM YYYY',
    default_language: 'en',
    default_seo_title: 'ZOVII — Shop Happy, Live Happy.',
    default_seo_description: '',
    announcement_text: '',
    announcement_active: false,
    maintenance_mode: false,
    shopping_config: { cod_enabled: true, online_payments_enabled: true, min_order_amount: '0', allow_guest_cart: true, return_window_days: '7' },
    notification_prefs: { email_orders: true, sms_alerts: false, admin_low_stock_alerts: true },
    legal_pages: { privacy_summary: '', terms_summary: '', shipping_summary: '', returns_summary: '' },
  });
  const [gatewayDiag, setGatewayDiag] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { website } = await settingsService.getAll();
      if (website) {
        setWebsiteId(website.id);
        setForm({
          store_name: website.store_name || 'ZOVII',
          tagline: website.tagline || 'Shop Happy, Live Happy.',
          logo_url: website.logo_url || '',
          favicon_url: website.favicon_url || '',
          support_email: website.support_email || '',
          support_phone: website.support_phone || '',
          business_address: website.business_address || '',
          registered_state: website.registered_state || '',
          registered_pin_code: website.registered_pin_code || '',
          gstin: website.gstin || '',
          website_url: website.website_url || '',
          currency_code: website.currency_code || 'INR',
          currency_symbol: website.currency_symbol || '₹',
          country_code: website.country_code || 'IN',
          timezone: website.timezone || 'Asia/Kolkata',
          date_format: website.date_format || 'DD MMM YYYY',
          default_language: website.default_language || 'en',
          default_seo_title: website.default_seo_title || 'ZOVII — Shop Happy, Live Happy.',
          default_seo_description: website.default_seo_description || '',
          announcement_text: website.announcement_text || '',
          announcement_active: Boolean(website.announcement_active),
          maintenance_mode: Boolean(website.maintenance_mode),
          shopping_config: {
            cod_enabled: website.shopping_config?.cod_enabled ?? true,
            online_payments_enabled: website.shopping_config?.online_payments_enabled ?? true,
            min_order_amount: website.shopping_config?.min_order_amount ?? '0',
            allow_guest_cart: website.shopping_config?.allow_guest_cart ?? true,
            return_window_days: website.shopping_config?.return_window_days ?? '7',
          },
          notification_prefs: {
            email_orders: website.notification_prefs?.email_orders ?? true,
            sms_alerts: website.notification_prefs?.sms_alerts ?? false,
            admin_low_stock_alerts: website.notification_prefs?.admin_low_stock_alerts ?? true,
          },
          legal_pages: {
            privacy_summary: website.legal_pages?.privacy_summary || '',
            terms_summary: website.legal_pages?.terms_summary || '',
            shipping_summary: website.legal_pages?.shipping_summary || '',
            returns_summary: website.legal_pages?.returns_summary || '',
          },
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    paymentService.getIntegrationDiagnostics().then(setGatewayDiag).catch(() => {});
  }, [load]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!canManage) return;
    const gstErr = validateGstin(form.gstin);
    if (gstErr) {
      addToast({ type: 'error', title: 'Invalid GSTIN', message: gstErr });
      return;
    }
    setSaving(true);
    try {
      const updated = await settingsService.updateWebsiteSettings(websiteId, form);
      setWebsiteId(updated.id);
      addToast({ type: 'success', title: 'Website & store settings saved' });
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Website & Store Settings"
        subtitle="Configure ZOVII store identity, registered business address, preferences, shopping rules, notifications, and policies."
        breadcrumbs={[{ label: 'Administration' }, { label: 'Settings' }]}
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <Card>
            <CardHeader title="1. Store Identity & Branding" subtitle={canManage ? 'Editable by authorized settings managers.' : 'Read-only view.'} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Store Name" id="st-name" required><Input id="st-name" value={form.store_name} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, store_name: e.target.value }))} /></FormField>
              <FormField label="Tagline" id="st-tag"><Input id="st-tag" value={form.tagline} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))} /></FormField>
              <FormField label="Support Email" id="st-email"><Input id="st-email" type="email" value={form.support_email} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, support_email: e.target.value }))} /></FormField>
              <FormField label="Support Phone" id="st-phone"><Input id="st-phone" value={form.support_phone} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, support_phone: e.target.value }))} /></FormField>
              <FormField label="Logo URL (Optional)" id="st-logo"><Input id="st-logo" value={form.logo_url} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, logo_url: e.target.value }))} /></FormField>
              <FormField label="Favicon URL (Optional)" id="st-fav"><Input id="st-fav" value={form.favicon_url} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, favicon_url: e.target.value }))} /></FormField>
            </div>
          </Card>

          <Card>
            <CardHeader title="2. Registered Business Address & Tax ID" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Registered Business Address" id="st-addr" className="sm:col-span-2">
                <Textarea id="st-addr" rows={2} value={form.business_address} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, business_address: e.target.value }))} />
              </FormField>
              <FormField label="GSTIN (If Applicable)" id="st-gstin">
                <Input id="st-gstin" value={form.gstin} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))} placeholder="15-char GSTIN" />
              </FormField>
              <FormField label="Registered State" id="st-regstate">
                <Input id="st-regstate" value={form.registered_state} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, registered_state: e.target.value }))} placeholder="Karnataka" />
              </FormField>
              <FormField label="Registered PIN Code" id="st-regpin">
                <Input id="st-regpin" value={form.registered_pin_code} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, registered_pin_code: e.target.value }))} placeholder="560001" />
              </FormField>
              <FormField label="Canonical Website URL" id="st-weburl">
                <Input id="st-weburl" value={form.website_url} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, website_url: e.target.value }))} placeholder="https://zovii.vercel.app" />
              </FormField>
              <FormField label="Country Code" id="st-country">
                <Input id="st-country" value={form.country_code} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, country_code: e.target.value }))} />
              </FormField>
            </div>
          </Card>

          <Card>
            <CardHeader title="3. Regional & Store Preferences" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
              <FormField label="Currency Code" id="st-cur"><Input id="st-cur" value={form.currency_code} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, currency_code: e.target.value }))} /></FormField>
              <FormField label="Currency Symbol" id="st-sym"><Input id="st-sym" value={form.currency_symbol} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, currency_symbol: e.target.value }))} /></FormField>
              <FormField label="Default Language" id="st-lang">
                <Select id="st-lang" value={form.default_language} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, default_language: e.target.value }))}>
                  <option value="en">English</option>
                  <option value="hi">Hindi (Future Ready)</option>
                  <option value="kn">Kannada (Future Ready)</option>
                </Select>
              </FormField>
              <FormField label="Timezone" id="st-tz"><Input id="st-tz" value={form.timezone} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))} /></FormField>
              <FormField label="Date Format" id="st-df"><Input id="st-df" value={form.date_format} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, date_format: e.target.value }))} /></FormField>
              <FormField label="Announcement Bar Text" id="st-ann"><Input id="st-ann" value={form.announcement_text} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, announcement_text: e.target.value }))} /></FormField>
            </div>
            <div className="flex flex-wrap gap-6">
              <Checkbox id="st-ann-act" label="Show announcement strip" disabled={!canManage || loading} checked={form.announcement_active} onChange={(e) => setForm((f) => ({ ...f, announcement_active: e.target.checked }))} />
              <Checkbox id="st-maint" label="Enable maintenance mode" disabled={!canManage || loading} checked={form.maintenance_mode} onChange={(e) => setForm((f) => ({ ...f, maintenance_mode: e.target.checked }))} />
            </div>
          </Card>

          <Card>
            <CardHeader title="4. Shopping & Notification Configuration" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <FormField label="Default Minimum Order (₹)" id="st-minord">
                <Input id="st-minord" type="number" value={form.shopping_config.min_order_amount} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, shopping_config: { ...f.shopping_config, min_order_amount: e.target.value } }))} />
              </FormField>
              <FormField label="Default Return Window (Days)" id="st-retdays">
                <Input id="st-retdays" type="number" value={form.shopping_config.return_window_days} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, shopping_config: { ...f.shopping_config, return_window_days: e.target.value } }))} />
              </FormField>
            </div>
            <div className="flex flex-wrap gap-5">
              <Checkbox id="st-rzp" label="Enable Online Payments (Razorpay)" disabled={!canManage || loading} checked={form.shopping_config.online_payments_enabled} onChange={(e) => setForm((f) => ({ ...f, shopping_config: { ...f.shopping_config, online_payments_enabled: e.target.checked } }))} />
              <Checkbox id="st-cod" label="Allow Cash on Delivery" disabled={!canManage || loading} checked={form.shopping_config.cod_enabled} onChange={(e) => setForm((f) => ({ ...f, shopping_config: { ...f.shopping_config, cod_enabled: e.target.checked } }))} />
              <Checkbox id="st-guest" label="Allow guest shopping cart" disabled={!canManage || loading} checked={form.shopping_config.allow_guest_cart} onChange={(e) => setForm((f) => ({ ...f, shopping_config: { ...f.shopping_config, allow_guest_cart: e.target.checked } }))} />
              <Checkbox id="st-emailord" label="Customer order emails" disabled={!canManage || loading} checked={form.notification_prefs.email_orders} onChange={(e) => setForm((f) => ({ ...f, notification_prefs: { ...f.notification_prefs, email_orders: e.target.checked } }))} />
              <Checkbox id="st-lowalert" label="Admin low-stock alerts" disabled={!canManage || loading} checked={form.notification_prefs.admin_low_stock_alerts} onChange={(e) => setForm((f) => ({ ...f, notification_prefs: { ...f.notification_prefs, admin_low_stock_alerts: e.target.checked } }))} />
            </div>
          </Card>

          <Card>
            <CardHeader title="5. SEO & Legal Policies" />
            <div className="space-y-4">
              <FormField label="Default SEO Title" id="st-seot"><Input id="st-seot" value={form.default_seo_title} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, default_seo_title: e.target.value }))} /></FormField>
              <FormField label="Default SEO Description" id="st-seod"><Textarea id="st-seod" rows={2} value={form.default_seo_description} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, default_seo_description: e.target.value }))} /></FormField>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Privacy Policy Text" id="st-priv"><Textarea id="st-priv" rows={2} value={form.legal_pages.privacy_summary} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, legal_pages: { ...f.legal_pages, privacy_summary: e.target.value } }))} /></FormField>
                <FormField label="Terms & Conditions Text" id="st-terms"><Textarea id="st-terms" rows={2} value={form.legal_pages.terms_summary} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, legal_pages: { ...f.legal_pages, terms_summary: e.target.value } }))} /></FormField>
                <FormField label="Shipping Policy Text" id="st-ship"><Textarea id="st-ship" rows={2} value={form.legal_pages.shipping_summary} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, legal_pages: { ...f.legal_pages, shipping_summary: e.target.value } }))} /></FormField>
                <FormField label="Return & Refund Policy Text" id="st-retp"><Textarea id="st-retp" rows={2} value={form.legal_pages.returns_summary} disabled={!canManage || loading} onChange={(e) => setForm((f) => ({ ...f, legal_pages: { ...f.legal_pages, returns_summary: e.target.value } }))} /></FormField>
              </div>
              {canManage && (
                <div className="flex justify-end pt-2">
                  <Button type="submit" loading={saving}>Save All Settings</Button>
                </div>
              )}
            </div>
          </Card>
          {gatewayDiag && (
            <Card>
              <CardHeader
                title="6. Razorpay Gateway & Webhook Diagnostics (Secrets-Safe)"
                subtitle="Key secrets and webhook signing secrets live strictly in Supabase Edge Function secrets and are never readable in the browser."
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded border border-border bg-canvas/40 p-3 space-y-1">
                  <p className="font-semibold text-ink">Gateway Mode &amp; Public Key</p>
                  <p className="text-ink-muted">Public Key ID: <span className="font-mono text-ink">{gatewayDiag.publicKeyId}</span></p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <span>Environment:</span>
                    <Badge tone={gatewayDiag.mode === 'live' ? 'success' : 'warning'}>{gatewayDiag.mode}</Badge>
                  </div>
                </div>
                <div className="rounded border border-border bg-canvas/40 p-3 space-y-1">
                  <p className="font-semibold text-ink">Webhook Endpoint &amp; Status</p>
                  <p className="font-mono text-[11px] break-all text-ink-muted">{gatewayDiag.webhookUrl || 'Configure VITE_SUPABASE_URL'}</p>
                  <p className="text-ink-muted">
                    Last Webhook:{' '}
                    {gatewayDiag.latestWebhook
                      ? `${gatewayDiag.latestWebhook.event_type} (${gatewayDiag.latestWebhook.processing_status}) · ${formatDate(gatewayDiag.latestWebhook.received_at, true)}`
                      : 'No events received yet'}
                  </p>
                </div>
              </div>
            </Card>
          )}
        </form>
      )}
    </div>
  );
}
