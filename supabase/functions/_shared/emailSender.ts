import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

/**
 * Transactional email dispatcher via configured provider (Resend API).
 * Logs honest delivery outcomes; never reports email delivery as sent unless confirmed.
 */
export async function sendTransactionalEmail(
  admin: SupabaseClient,
  {
    templateCode,
    to,
    subject,
    html,
    entityType,
    entityId,
  }: {
    templateCode: string;
    to: string;
    subject: string;
    html: string;
    entityType?: string;
    entityId?: string;
  }
) {
  const apiKey = (Deno.env.get('RESEND_API_KEY') || '').trim();
  const fromAddress = (Deno.env.get('EMAIL_FROM') || '').trim();

  if (!apiKey || !fromAddress || !to) {
    await admin.from('email_delivery_logs').insert({
      template_code: templateCode,
      recipient_email: to || '',
      entity_type: entityType || null,
      entity_id: entityId || null,
      provider: 'unconfigured',
      status: 'skipped_unconfigured',
      error_message: 'RESEND_API_KEY or EMAIL_FROM secret is not configured.',
    });
    return { sent: false, skipped: true };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [to],
        subject,
        html,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || `Email provider rejected request (${res.status})`);
    }

    await admin.from('email_delivery_logs').insert({
      template_code: templateCode,
      recipient_email: to,
      entity_type: entityType || null,
      entity_id: entityId || null,
      provider: 'resend',
      provider_message_id: data?.id || null,
      status: 'sent',
      sent_at: new Date().toISOString(),
    });
    return { sent: true, id: data?.id || null };
  } catch (err) {
    await admin.from('email_delivery_logs').insert({
      template_code: templateCode,
      recipient_email: to,
      entity_type: entityType || null,
      entity_id: entityId || null,
      provider: 'resend',
      status: 'failed',
      error_message: err instanceof Error ? err.message : 'Email send failed',
    });
    return { sent: false, error: err instanceof Error ? err.message : 'Email send failed' };
  }
}
