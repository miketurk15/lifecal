// Scheduled function — runs every Monday at 9:00 AM UTC.
// Set up in Supabase dashboard: Edge Functions > send-weekly-email > Schedule
//   Cron expression: 0 9 * * 1
//
// It queries all active subscribers and sends each one a fresh calendar email.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildCalendarEmail } from "../_shared/calendar.ts";
import { sendEmail } from "../_shared/mailer.ts";

const SITE_URL = Deno.env.get("SITE_URL") ?? "https://lifecal.io";
const SEND_DELAY_MS = 50; // stay well within Resend's rate limits

interface Subscriber {
  public_id: string;
  first_name: string;
  email: string;
  birth_date: string;
}

Deno.serve(async (req: Request): Promise<Response> => {
  // Supabase invokes scheduled functions with a POST + service-role key in Authorization.
  // We trust the service-role JWT; no extra secret needed here.
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response("Server misconfiguration", { status: 500 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  // Fetch all active, confirmed subscribers
  const { data: subscribers, error } = await supabase
    .from("subscribers")
    .select("public_id, first_name, email, birth_date")
    .eq("is_unsubscribed", false)
    .not("confirmed_at", "is", null)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Failed to fetch subscribers:", error);
    return new Response(JSON.stringify({ ok: false, error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rows = (subscribers ?? []) as Subscriber[];
  console.log(`Sending weekly email to ${rows.length} subscribers`);

  let sent = 0;
  let failed = 0;
  const failures: string[] = [];

  for (const subscriber of rows) {
    try {
      const unsubscribeUrl = `${SITE_URL}/unsubscribe?id=${subscriber.public_id}`;
      const { subject, html } = buildCalendarEmail({
        firstName: subscriber.first_name,
        birthDate: subscriber.birth_date,
        unsubscribeUrl,
      });
      await sendEmail({ to: subscriber.email, subject, html });
      sent++;
    } catch (err) {
      failed++;
      failures.push(`${subscriber.email}: ${String(err)}`);
      console.error(`Failed for ${subscriber.email}:`, err);
    }

    // Small delay between sends to stay within API rate limits
    if (SEND_DELAY_MS > 0) {
      await new Promise((resolve) => setTimeout(resolve, SEND_DELAY_MS));
    }
  }

  const result = { ok: true, sent, failed, failures };
  console.log("Weekly send complete:", result);
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
