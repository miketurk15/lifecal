// Public signup endpoint. All new subscribers come through here.
//
// Validates:
//   1. Honeypot field is empty (catches naive bots)
//   2. Cloudflare Turnstile token (catches sophisticated bots)
//   3. Required fields present and reasonable
// Then inserts via service_role, bypassing RLS.
//
// Deploy with --no-verify-jwt so anon users can call it without a JWT.
// CORS is handled explicitly since browsers preflight cross-origin POSTs.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const TURNSTILE_SECRET_KEY = Deno.env.get("TURNSTILE_SECRET_KEY") ?? "";
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

interface SignupPayload {
  first_name?: string;
  last_name?: string;
  email?: string;
  birth_date?: string;
  timezone?: string;
  cf_turnstile_response?: string;
  website_url?: string; // honeypot field — must be empty
}

async function verifyTurnstile(token: string, remoteIp: string | null): Promise<boolean> {
  if (!TURNSTILE_SECRET_KEY) {
    console.error("TURNSTILE_SECRET_KEY not configured");
    return false;
  }

  const formData = new FormData();
  formData.append("secret", TURNSTILE_SECRET_KEY);
  formData.append("response", token);
  if (remoteIp) formData.append("remoteip", remoteIp);

  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    return data.success === true;
  } catch (err) {
    console.error("Turnstile verify failed:", err);
    return false;
  }
}

function cleanString(v: unknown): string {
  return String(v ?? "").trim();
}

Deno.serve(async (req: Request): Promise<Response> => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  let payload: SignupPayload;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  // 1. Honeypot — bot fills every field; humans never see this one
  if (payload.website_url && payload.website_url.trim() !== "") {
    console.log("Blocked by honeypot");
    // Fake success so bots don't learn they were caught
    return jsonResponse({ ok: true });
  }

  // 2. Basic field validation
  const firstName = cleanString(payload.first_name);
  const lastName = cleanString(payload.last_name);
  const email = cleanString(payload.email).toLowerCase();
  const birthDate = cleanString(payload.birth_date);
  const timezone = cleanString(payload.timezone) || "UTC";
  const turnstileToken = cleanString(payload.cf_turnstile_response);

  if (!firstName || !lastName || !email || !birthDate) {
    return jsonResponse({ error: "Missing required fields" }, 400);
  }
  if (!email.includes("@") || email.length > 254) {
    return jsonResponse({ error: "Invalid email address" }, 400);
  }
  if (firstName.length > 80 || lastName.length > 80) {
    return jsonResponse({ error: "Name too long" }, 400);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return jsonResponse({ error: "Invalid birth date format" }, 400);
  }

  // 3. Turnstile — sophisticated bots that skip the honeypot get caught here
  if (!turnstileToken) {
    return jsonResponse({ error: "Verification required" }, 400);
  }
  const remoteIp = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for");
  const passed = await verifyTurnstile(turnstileToken, remoteIp);
  if (!passed) {
    console.log("Blocked by Turnstile");
    return jsonResponse({ error: "Verification failed. Please refresh and try again." }, 400);
  }

  // 4. Insert via service_role (bypasses RLS)
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Server misconfiguration" }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const { error } = await supabase.from("subscribers").insert({
    first_name: firstName,
    last_name: lastName,
    email,
    birth_date: birthDate,
    timezone,
    marketing_consent: true,
    is_unsubscribed: false,
  });

  if (error) {
    if (error.code === "23505") {
      return jsonResponse({ error: "That email is already subscribed." }, 409);
    }
    console.error("Insert error:", error);
    return jsonResponse({ error: "Something went wrong. Please try again." }, 500);
  }

  return jsonResponse({ ok: true });
});
