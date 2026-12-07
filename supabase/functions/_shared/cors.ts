/**
 * Strict CORS allowlist for ZOVII browser-called Edge Functions.
 * Configure ALLOWED_ORIGINS (comma-separated) or APP_BASE_URL in Supabase secrets.
 */

export function getAllowedOrigins(): string[] {
  const configured = Deno.env.get('ALLOWED_ORIGINS') || '';
  const appBase = Deno.env.get('APP_BASE_URL') || '';
  const list = [...configured.split(','), appBase]
    .map((v) => v.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return list.length > 0 ? list : ['https://zovii.vercel.app', 'http://localhost:5173'];
}

export function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = (req.headers.get('origin') || '').replace(/\/+$/, '');
  const allowed = getAllowedOrigins();
  const allowOrigin = origin && allowed.includes(origin) ? origin : allowed[0];

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

export function jsonResponse(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      'Content-Type': 'application/json',
    },
  });
}
