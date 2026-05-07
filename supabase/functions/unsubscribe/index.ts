// Handles GET requests from the unsubscribe link in emails.
// URL format: /functions/v1/unsubscribe?id=<public_uuid>
//
// On success it redirects to /unsubscribe.html?status=done
// On failure it redirects to /unsubscribe.html?status=error

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SITE_URL = Deno.env.get("SITE_URL") ?? "https://lifecal.io";

Deno.serve(async (req: Request): Promise<Response> => {
  const url = new URL(req.url);
  const publicId = url.searchParams.get("id");

  const redirect = (status: string) =>
    Response.redirect(`${SITE_URL}/unsubscribe.html?status=${status}`, 302);

  if (!publicId) {
    return redirect("missing");
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceRoleKey) {
    return redirect("error");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const { error } = await supabase
    .from("subscribers")
    .update({ is_unsubscribed: true })
    .eq("public_id", publicId)
    .eq("is_unsubscribed", false); // no-op if already unsubscribed

  if (error) {
    console.error("Unsubscribe error:", error);
    return redirect("error");
  }

  console.log(`Unsubscribed public_id=${publicId}`);
  return redirect("done");
});
