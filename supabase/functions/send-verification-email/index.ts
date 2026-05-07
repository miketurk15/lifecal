// Triggered by a Supabase Database Webhook on INSERT to public.subscribers.
// Sends the "Verify your email" message with a one-click confirmation link.
// The welcome calendar email is NOT sent until the user clicks that link.
//
// Supabase Dashboard setup: Database > Webhooks > Create webhook
//   Table: subscribers | Event: INSERT | URL: <function URL>
//   Header: Authorization: Bearer <SUPABASE_WEBHOOK_SECRET>

import { buildVerificationEmail } from "../_shared/calendar.ts";
import { sendEmail } from "../_shared/mailer.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";

// Auth: this function is deployed WITH JWT verification (default).
// Supabase's webhook system signs every call with a service-role JWT,
// which Supabase verifies before routing to this function. So if we
// reach this code, the caller is already authenticated as Supabase.

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  let payload: { type: string; record: Record<string, string> };
  try {
    payload = await req.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  if (payload.type !== "INSERT" || !payload.record) {
    return new Response("Ignored", { status: 200 });
  }

  const subscriber = payload.record;

  if (!subscriber.email || !subscriber.first_name || !subscriber.confirmation_token) {
    return new Response("Missing required fields", { status: 400 });
  }

  // Verify link points at the verify-email Edge Function
  const verifyUrl = `${SUPABASE_URL}/functions/v1/verify-email?token=${subscriber.confirmation_token}`;

  try {
    const { subject, html } = buildVerificationEmail({
      firstName: subscriber.first_name,
      verifyUrl,
    });

    await sendEmail({ to: subscriber.email, subject, html });

    console.log(`Verification email sent to ${subscriber.email}`);
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Failed to send verification email:", err);
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
