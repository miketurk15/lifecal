// Handles GET requests from the "Verify my email" link.
// URL format: /functions/v1/verify-email?token=<confirmation_token>
//
// Flow:
//   1. Find subscriber by confirmation_token
//   2. If already confirmed, redirect to /verified.html?status=already
//   3. Mark confirmed_at = now()
//   4. Send the welcome calendar email
//   5. Redirect to /verified.html?status=done
//
// On any error: redirect to /verified.html?status=error or ?status=invalid

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildCalendarEmail } from "../_shared/calendar.ts";
import { sendEmail } from "../_shared/mailer.ts";

const SITE_URL = Deno.env.get("SITE_URL") ?? "https://lifecal.io";

Deno.serve(async (req: Request): Promise<Response> => {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");

  const redirect = (status: string) =>
    Response.redirect(`${SITE_URL}/verified.html?status=${status}`, 302);

  if (!token) {
    return redirect("invalid");
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    return redirect("error");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  // Look up the subscriber by token
  const { data: subscriber, error: selectError } = await supabase
    .from("subscribers")
    .select("public_id, first_name, email, birth_date, confirmed_at, is_unsubscribed")
    .eq("confirmation_token", token)
    .maybeSingle();

  if (selectError) {
    console.error("Lookup error:", selectError);
    return redirect("error");
  }

  if (!subscriber) {
    return redirect("invalid");
  }

  if (subscriber.is_unsubscribed) {
    return redirect("invalid");
  }

  if (subscriber.confirmed_at) {
    // Already confirmed — don't resend the welcome email
    return redirect("already");
  }

  // Mark as confirmed
  const { error: updateError } = await supabase
    .from("subscribers")
    .update({ confirmed_at: new Date().toISOString() })
    .eq("confirmation_token", token);

  if (updateError) {
    console.error("Update error:", updateError);
    return redirect("error");
  }

  // Send the welcome calendar email
  try {
    const unsubscribeUrl = `${SITE_URL}/unsubscribe?id=${subscriber.public_id}`;
    const { subject, html } = buildCalendarEmail({
      firstName: subscriber.first_name,
      birthDate: subscriber.birth_date,
      unsubscribeUrl,
    });
    await sendEmail({ to: subscriber.email, subject, html });

    // Record that we sent their first email
    await supabase
      .from("subscribers")
      .update({ last_email_sent: new Date().toISOString() })
      .eq("confirmation_token", token);

    console.log(`Verified and sent welcome email to ${subscriber.email}`);
  } catch (err) {
    console.error("Welcome email failed (but verification succeeded):", err);
    // Still redirect to success — their account is confirmed even if the email fails
  }

  return redirect("done");
});
