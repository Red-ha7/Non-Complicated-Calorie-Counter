import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2.117.2";

// Browsers on these origins may call the functions. Phone apps send no Origin header, so CORS never applies to them.
const ALLOWED_ORIGINS = ["https://nc3snacks.vercel.app"];
const isLocalDev = (o: string) => /^http:\/\/(localhost|127\.0\.0\.1|[a-z0-9-]+\.localhost)(:\d+)?$/.test(o);

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...extra },
  });
}

export function preflight(req: Request): Response | null {
  return req.method === "OPTIONS" ? new Response("ok", { headers: corsHeaders }) : null;
}

/** Deno.serve wrapper: answers preflights and adds the allowed-origin header to every response. */
export function serve(handler: (req: Request) => Response | Promise<Response>) {
  Deno.serve(async (req) => {
    const origin = req.headers.get("Origin") ?? "";
    const ok = ALLOWED_ORIGINS.includes(origin) || isLocalDev(origin);
    const res = req.method === "OPTIONS" ? new Response("ok", { headers: corsHeaders }) : await handler(req);
    const headers = new Headers(res.headers);
    headers.set("Vary", "Origin");
    if (ok) headers.set("Access-Control-Allow-Origin", origin);
    return new Response(res.body, { status: res.status, headers });
  });
}

/** Identify the caller from their JWT. Returns null when the token is missing or invalid. */
export async function getUser(req: Request): Promise<User | null> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;
  const client = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data, error } = await client.auth.getUser(authHeader.slice(7));
  return error ? null : data.user;
}

/** Service-role client. Server-side only: this key is never sent to the browser. */
export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
}

/** Fixed-window per-user rate limit backed by public.check_rate_limit. */
export async function allowed(userId: string, bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await adminClient().rpc("check_rate_limit", {
    p_user: userId,
    p_bucket: bucket,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  // If the limiter itself is down, fail closed: these endpoints cost money or hit third parties.
  return !error && data === true;
}

/** Fixed-window cap shared by ALL users, so a swarm of new accounts can't burn the free quotas. */
export async function allowedGlobal(bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await adminClient().rpc("check_global_limit", {
    p_bucket: bucket,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  return !error && data === true;
}
