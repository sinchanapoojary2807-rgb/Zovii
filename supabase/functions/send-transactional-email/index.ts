import { buildCorsHeaders, jsonResponse } from '../_shared/cors.ts';
import { sendTransactionalEmail } from '../_shared/emailSender.ts';
import { requireAdminPermission } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: buildCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed' }, 405);
  }

  try {
    const { admin } = await requireAdminPermission(req, 'orders.read');
    const body = await req.json().catch(() => ({}));
    const { templateCode, to, subject, html, entityType, entityId } = body;

    if (!templateCode || !to || !subject || !html) {
      return jsonResponse(req, { error: 'templateCode, to, subject, and html are required.' }, 400);
    }

    const result = await sendTransactionalEmail(admin, {
      templateCode,
      to,
      subject,
      html,
      entityType,
      entityId,
    });

    return jsonResponse(req, result, result.sent || result.skipped ? 200 : 502);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Email dispatch error';
    const status = msg.startsWith('Forbidden') ? 403 : 401;
    return jsonResponse(req, { error: msg }, status);
  }
});
