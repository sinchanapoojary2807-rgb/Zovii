import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { handleRazorpayWebhook } from './handler.ts';

Deno.serve((req) =>
  handleRazorpayWebhook(req, {
    getAdmin: getSupabaseAdmin,
  })
);
