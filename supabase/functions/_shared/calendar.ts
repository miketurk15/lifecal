const LIFESPAN_YEARS = 90;
const WEEKS_PER_YEAR = 52;
const TOTAL_WEEKS = LIFESPAN_YEARS * WEEKS_PER_YEAR;

function parseDateUTC(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildVerificationEmail(params: {
  firstName: string;
  verifyUrl: string;
}): { subject: string; html: string } {
  const subject = "Confirm your Life.Cal subscription";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f7f3ee;font-family:Georgia,serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f3ee;">
  <tr>
    <td align="center" style="padding:40px 16px;">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fffaf5;border-radius:16px;overflow:hidden;">

        <tr>
          <td style="padding:36px 40px 16px;">
            <p style="margin:0 0 10px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#6b584a;font-family:Arial,sans-serif;">Life.Cal Newsletter</p>
            <h1 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#1f1712;line-height:1.4;font-family:Georgia,serif;">
              Hi ${escapeHtml(params.firstName)}, one quick step.
            </h1>
            <p style="margin:0 0 14px;font-size:15px;color:#1f1712;line-height:1.7;font-family:Georgia,serif;">
              Confirm your email address and your personalized life calendar will land in your inbox within a minute.
            </p>
            <p style="margin:0;font-size:13px;color:#6b584a;line-height:1.7;font-family:Georgia,serif;">
              This extra step keeps the list real &mdash; only actual humans with real inboxes get in.
            </p>
          </td>
        </tr>

        <tr>
          <td align="center" style="padding:16px 40px 32px;">
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td style="background:#d45b7a;border-radius:999px;">
                  <a href="${params.verifyUrl}" style="display:inline-block;padding:14px 36px;color:#fff;text-decoration:none;font-family:Arial,sans-serif;font-size:14px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">
                    Verify my email
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <tr>
          <td style="padding:0 40px 28px;">
            <p style="margin:0 0 8px;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;">
              Button not working? Paste this link into your browser:
            </p>
            <p style="margin:0;font-size:11px;color:#6b584a;font-family:monospace;word-break:break-all;">
              ${escapeHtml(params.verifyUrl)}
            </p>
          </td>
        </tr>

        <tr>
          <td style="padding:20px 40px;background:#f7f3ee;border-top:1px solid #dccfc3;">
            <p style="margin:0;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;text-align:center;line-height:1.6;">
              Didn&rsquo;t sign up? Just ignore this email &mdash; you won&rsquo;t hear from us again.
            </p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  return { subject, html };
}

export function buildCalendarEmail(params: {
  firstName: string;
  birthDate: string;
  unsubscribeUrl: string;
}): { subject: string; html: string } {
  const todayUTC = new Date();
  const birth = parseDateUTC(params.birthDate);

  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  const weeksLived = Math.min(
    Math.max(0, Math.floor((todayUTC.getTime() - birth.getTime()) / msPerWeek)),
    TOTAL_WEEKS,
  );
  const weeksRemaining = TOTAL_WEEKS - weeksLived;
  const yearsLived = Math.floor(weeksLived / WEEKS_PER_YEAR);
  const pctLived = ((weeksLived / TOTAL_WEEKS) * 100).toFixed(1);

  // The grid is rendered by the calendar-image Edge Function and embedded as
  // a single <img>. Without this, 4,680 inline <td> cells push the email past
  // Gmail's 102KB clip limit and the grid gets cut off mid-render.
  // Add a cache-buster so Gmail's image proxy doesn't serve a stale version.
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const cacheBuster = Math.floor(Date.now() / 1000);
  const calendarImageUrl = `${supabaseUrl}/functions/v1/calendar-image?weeks=${weeksLived}&v=${cacheBuster}`;

  const subject = `Your life in weeks — ${weeksLived.toLocaleString()} lived, ${weeksRemaining.toLocaleString()} ahead`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f7f3ee;font-family:Georgia,serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f3ee;">
  <tr>
    <td align="center" style="padding:40px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fffaf5;border-radius:16px;overflow:hidden;">

        <!-- Header -->
        <tr>
          <td style="padding:36px 40px 24px;border-bottom:1px solid #dccfc3;">
            <p style="margin:0 0 10px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#6b584a;font-family:Arial,sans-serif;">Life.Cal Newsletter</p>
            <h1 style="margin:0;font-size:20px;font-weight:700;color:#1f1712;line-height:1.4;font-family:Georgia,serif;">
              Hi ${escapeHtml(params.firstName)} &mdash; here is your life in weeks.
            </h1>
          </td>
        </tr>

        <!-- Stats row -->
        <tr>
          <td style="padding:28px 40px 16px;">
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td style="padding-right:24px;">
                  <p style="margin:0;font-size:28px;font-weight:700;color:#d45b7a;font-family:Arial,sans-serif;line-height:1;">${weeksLived.toLocaleString()}</p>
                  <p style="margin:5px 0 0;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;">weeks lived</p>
                </td>
                <td style="padding-right:24px;">
                  <p style="margin:0;font-size:28px;font-weight:700;color:#61b5c0;font-family:Arial,sans-serif;line-height:1;">${weeksRemaining.toLocaleString()}</p>
                  <p style="margin:5px 0 0;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;">weeks ahead</p>
                </td>
                <td style="padding-right:24px;">
                  <p style="margin:0;font-size:28px;font-weight:700;color:#1f1712;font-family:Arial,sans-serif;line-height:1;">${yearsLived}</p>
                  <p style="margin:5px 0 0;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;">years old</p>
                </td>
                <td>
                  <p style="margin:0;font-size:28px;font-weight:700;color:#6b584a;font-family:Arial,sans-serif;line-height:1;">${pctLived}%</p>
                  <p style="margin:5px 0 0;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;">of life used</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Calendar grid (rendered as SVG by calendar-image Edge Function) -->
        <tr>
          <td style="padding:8px 40px 28px;" align="center">
            <img src="${calendarImageUrl}" alt="Your life in weeks — ${weeksLived.toLocaleString()} lived, ${weeksRemaining.toLocaleString()} ahead" width="520" style="display:block;width:100%;max-width:520px;height:auto;border:0;outline:none;">
            <p style="margin:14px 0 0;font-size:10px;color:#6b584a;font-family:Arial,sans-serif;text-align:left;">
              <span style="display:inline-block;width:7px;height:7px;background:#d45b7a;vertical-align:middle;margin-right:3px;"></span>weeks lived &nbsp;&nbsp;
              <span style="display:inline-block;width:7px;height:7px;background:#1f1712;vertical-align:middle;margin-right:3px;"></span>this week &nbsp;&nbsp;
              <span style="display:inline-block;width:7px;height:7px;background:#ede2d5;vertical-align:middle;margin-right:3px;"></span>weeks ahead
            </p>
            <p style="margin:8px 0 0;font-size:10px;color:#6b584a;font-family:Arial,sans-serif;text-align:left;">
              Calendar not showing? <a href="${calendarImageUrl}" style="color:#6b584a;">View it in your browser</a>.
            </p>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="padding:20px 40px;background:#f7f3ee;border-top:1px solid #dccfc3;">
            <p style="margin:0;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;text-align:center;line-height:1.6;">
              You&rsquo;re receiving this because you subscribed at Life.Cal.<br>
              <a href="${params.unsubscribeUrl}" style="color:#6b584a;">Unsubscribe</a>
            </p>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  return { subject, html };
}
