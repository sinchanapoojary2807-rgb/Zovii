/**
 * Strict CORS allowlist for ZOVII browser-called Edge Functions.
 * Configure ALLOWED_ORIGINS (comma-separated) or APP_BASE_URL in Supabase secrets.
 */

const DEFAULT_ORIGINS = ['https://zovii.vercel.app', 'http://localhost:5173', 'http://127.0.0.1:5173'];

export function getAllowedOrigins(): string[] {
  const configured = Deno.env.get('ALLOWED_ORIGINS') || '';
  const appBase = Deno.env.get('APP_BASE_URL') || '';
  const merged = new Set([
    ...DEFAULT_ORIGINS,
    ...configured.split(',').map((v) => v.trim().replace(/\/+$/, '')),
    appBase.trim().replace(/\/+$/, ''),
  ]);
  return Array.from(merged).filter(Boolean);
}

function isOriginAllowed(origin: string, allowed: string[]): boolean {
  if (!origin) return false;
  if (allowed.includes(origin)) return true;
  if (/^https:\/\/zovii(-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/i.test(origin)) return true;
  return false;
}

export function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = (req.headers.get('origin') || '').replace(/\/+$/, '');
  const allowed = getAllowedOrigins();
  const allowOrigin = isOriginAllowed(origin, allowed) ? origin : allowed[0];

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
