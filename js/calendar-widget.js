/* Life.Cal interactive calendar widget.
 * Renders a 52x90 dot grid on a <canvas> and (optionally) a live email preview iframe.
 *
 * Usage:
 *   LifeCalWidget.mount({
 *     root:            HTMLElement,            // container for the widget
 *     showEmailPreview: boolean,               // default true
 *     showNameField:   boolean,                // default true
 *     defaultName:     string,                 // default "Friend"
 *   });
 */
(function (global) {
  "use strict";

  var LIFESPAN_YEARS  = 90;
  var WEEKS_PER_YEAR  = 52;
  var TOTAL_WEEKS     = LIFESPAN_YEARS * WEEKS_PER_YEAR;

  var DOT = 6;
  var GAP = 3;
  var STEP = DOT + GAP;
  var LABEL_W = 28;

  var COLOR_LIVED   = "#d45b7a";
  var COLOR_CURRENT = "#1f1712";
  var COLOR_BORDER  = "#dccfc3";
  var COLOR_LABEL   = "#6b584a";

  function parseDateUTC(str) {
    var parts = str.split("-").map(Number);
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  }

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function computeStats(birthStr) {
    var birth = parseDateUTC(birthStr);
    var now = new Date();
    var todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

    var msPerWeek = 7 * 24 * 60 * 60 * 1000;
    var weeksLived = Math.min(
      Math.max(0, Math.floor((todayUTC - birth) / msPerWeek)),
      TOTAL_WEEKS
    );
    var weeksLeft  = TOTAL_WEEKS - weeksLived;
    var yearsLived = Math.floor(weeksLived / WEEKS_PER_YEAR);
    var pct        = ((weeksLived / TOTAL_WEEKS) * 100).toFixed(1);
    return { weeksLived: weeksLived, weeksLeft: weeksLeft, yearsLived: yearsLived, pct: pct };
  }

  function drawCalendar(canvas, weeksLived) {
    var ctx = canvas.getContext("2d");
    var canvasW = WEEKS_PER_YEAR * STEP - GAP + LABEL_W;
    var canvasH = LIFESPAN_YEARS * STEP - GAP;

    var dpr = global.devicePixelRatio || 1;
    canvas.width  = canvasW * dpr;
    canvas.height = canvasH * dpr;
    canvas.style.width  = canvasW + "px";
    canvas.style.height = canvasH + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasW, canvasH);

    var r = DOT / 2;

    for (var year = 0; year < LIFESPAN_YEARS; year++) {
      for (var week = 0; week < WEEKS_PER_YEAR; week++) {
        var idx = year * WEEKS_PER_YEAR + week;
        var cx  = week * STEP + r;
        var cy  = year * STEP + r;

        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);

        if (idx < weeksLived) {
          ctx.fillStyle = COLOR_LIVED;
          ctx.fill();
        } else if (idx === weeksLived) {
          ctx.fillStyle = COLOR_CURRENT;
          ctx.fill();
        } else {
          ctx.strokeStyle = COLOR_BORDER;
          ctx.lineWidth   = 1;
          ctx.stroke();
        }
      }

      if ((year + 1) % 10 === 0) {
        ctx.fillStyle = COLOR_LABEL;
        ctx.font = "9px Montserrat, Arial, sans-serif";
        ctx.textBaseline = "middle";
        ctx.fillText(String(year + 1), WEEKS_PER_YEAR * STEP + 4, year * STEP + r);
      }
    }
  }

  function buildEmailHtml(firstName, stats) {
    var weeksLived = stats.weeksLived;
    var weeksLeft  = stats.weeksLeft;
    var yearsLived = stats.yearsLived;
    var pctLived   = stats.pct;

    var gridRows = "";
    for (var year = 0; year < LIFESPAN_YEARS; year++) {
      var cells = "";
      for (var week = 0; week < WEEKS_PER_YEAR; week++) {
        var idx = year * WEEKS_PER_YEAR + week;
        var bg;
        if (idx < weeksLived) { bg = "#d45b7a"; }
        else if (idx === weeksLived) { bg = "#1f1712"; }
        else { bg = "#ede2d5"; }
        cells += '<td style="padding:0;width:7px;height:7px;">'
          + '<div style="width:5px;height:5px;border-radius:50%;background:' + bg + ';"></div>'
          + '</td>';
      }
      var label = (year + 1) % 10 === 0
        ? '<td style="padding:0 0 0 6px;font-family:Arial,sans-serif;font-size:11px;font-weight:600;color:#6b584a;white-space:nowrap;">' + (year + 1) + '</td>'
        : '<td></td>';
      gridRows += '<tr>' + cells + label + '</tr>';
    }

    var subject = 'Your life in weeks \u2014 ' + weeksLived.toLocaleString() + ' lived, ' + weeksLeft.toLocaleString() + ' ahead';

    return '<!DOCTYPE html><html lang="en"><head>'
      + '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
      + '<title>' + esc(subject) + '</title></head>'
      + '<body style="margin:0;padding:0;background:#f7f3ee;font-family:Georgia,serif;">'
      + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f3ee;">'
      + '<tr><td align="center" style="padding:40px 16px;">'
      + '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fffaf5;border-radius:16px;overflow:hidden;">'
      + '<tr><td style="padding:36px 40px 24px;border-bottom:1px solid #dccfc3;">'
      + '<p style="margin:0 0 10px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#6b584a;font-family:Arial,sans-serif;">Life.Cal Newsletter</p>'
      + '<h1 style="margin:0;font-size:20px;font-weight:700;color:#1f1712;line-height:1.4;font-family:Georgia,serif;">Hi ' + esc(firstName) + ' &mdash; here is your life in weeks.</h1>'
      + '</td></tr>'
      + '<tr><td style="padding:28px 40px 16px;">'
      + '<table role="presentation" cellpadding="0" cellspacing="0"><tr>'
      + '<td style="padding-right:24px;"><p style="margin:0;font-size:28px;font-weight:700;color:#d45b7a;font-family:Arial,sans-serif;line-height:1;">' + weeksLived.toLocaleString() + '</p><p style="margin:5px 0 0;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;">weeks lived</p></td>'
      + '<td style="padding-right:24px;"><p style="margin:0;font-size:28px;font-weight:700;color:#61b5c0;font-family:Arial,sans-serif;line-height:1;">' + weeksLeft.toLocaleString() + '</p><p style="margin:5px 0 0;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;">weeks ahead</p></td>'
      + '<td style="padding-right:24px;"><p style="margin:0;font-size:28px;font-weight:700;color:#1f1712;font-family:Arial,sans-serif;line-height:1;">' + yearsLived + '</p><p style="margin:5px 0 0;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;">years old</p></td>'
      + '<td><p style="margin:0;font-size:28px;font-weight:700;color:#6b584a;font-family:Arial,sans-serif;line-height:1;">' + pctLived + '%</p><p style="margin:5px 0 0;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;">of life used</p></td>'
      + '</tr></table></td></tr>'
      + '<tr><td style="padding:8px 40px 28px;">'
      + '<table role="presentation" cellpadding="0" cellspacing="1" style="border-collapse:separate;border-spacing:1px;">' + gridRows + '</table>'
      + '<p style="margin:10px 0 0;font-size:10px;color:#6b584a;font-family:Arial,sans-serif;">'
      + '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#d45b7a;vertical-align:middle;margin-right:3px;"></span>weeks lived &nbsp;&nbsp;'
      + '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#1f1712;vertical-align:middle;margin-right:3px;"></span>this week &nbsp;&nbsp;'
      + '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#ede2d5;vertical-align:middle;margin-right:3px;"></span>weeks ahead'
      + '</p></td></tr>'
      + '<tr><td style="padding:20px 40px;background:#f7f3ee;border-top:1px solid #dccfc3;">'
      + '<p style="margin:0;font-size:11px;color:#6b584a;font-family:Arial,sans-serif;text-align:center;line-height:1.6;">You&rsquo;re receiving this because you subscribed at Life.Cal.<br><span style="color:#6b584a;text-decoration:underline;">Unsubscribe</span></p>'
      + '</td></tr>'
      + '</table></td></tr></table></body></html>';
  }

  // Build the widget HTML inside a root container
  function mount(opts) {
    opts = opts || {};
    var root = opts.root;
    if (!root) throw new Error("LifeCalWidget.mount: root is required");

    var showEmailPreview = opts.showEmailPreview !== false;
    var showNameField    = opts.showNameField    !== false;
    var showStats        = opts.showStats        !== false;
    var showCanvas       = opts.showCanvas       !== false;
    var defaultName      = opts.defaultName || "Friend";

    var nameFieldHtml = showNameField
      ? '<div class="lcw-field">'
        + '<label class="lcw-label" for="lcw-name">First name</label>'
        + '<input type="text" class="lcw-input" id="lcw-name" value="' + esc(defaultName) + '">'
        + '</div>'
      : '';

    var statsHtml = showStats
      ? '<div class="lcw-stats">'
        +   '<div class="lcw-stat"><div class="lcw-stat-num" data-stat="weeks-lived" style="color:#d45b7a;">\u2014</div><div class="lcw-stat-label">Weeks lived</div></div>'
        +   '<div class="lcw-stat"><div class="lcw-stat-num" data-stat="weeks-left" style="color:#61b5c0;">\u2014</div><div class="lcw-stat-label">Weeks ahead</div></div>'
        +   '<div class="lcw-stat"><div class="lcw-stat-num" data-stat="years" style="color:#1f1712;">\u2014</div><div class="lcw-stat-label">Years old</div></div>'
        +   '<div class="lcw-stat"><div class="lcw-stat-num" data-stat="pct" style="color:#6b584a;">\u2014</div><div class="lcw-stat-label">Life used</div></div>'
        + '</div>'
      : '';

    var canvasHtml = showCanvas
      ? '<div class="lcw-canvas-card">'
        +   '<div class="lcw-canvas-header">'
        +     '<strong class="lcw-canvas-title">Your life in weeks</strong>'
        +     '<div class="lcw-legend">'
        +       '<span class="lcw-legend-item"><span class="lcw-legend-dot" style="background:#d45b7a;"></span>Lived</span>'
        +       '<span class="lcw-legend-item"><span class="lcw-legend-dot" style="background:#1f1712;"></span>This week</span>'
        +       '<span class="lcw-legend-item"><span class="lcw-legend-dot" style="border:1.5px solid #dccfc3;"></span>Ahead</span>'
        +     '</div>'
        +   '</div>'
        +   '<div class="lcw-canvas-wrap"><canvas class="lcw-canvas"></canvas></div>'
        + '</div>'
      : '';

    var emailPreviewHtml = showEmailPreview
      ? '<div class="lcw-section-label">Email preview</div>'
        + '<div class="lcw-email-card">'
        + '<div class="lcw-email-bar">'
        + '<div class="lcw-email-dot"></div><div class="lcw-email-dot"></div><div class="lcw-email-dot"></div>'
        + '<span class="lcw-email-title">Email as subscribers will see it</span>'
        + '</div>'
        + '<iframe class="lcw-email-iframe" title="Email preview" sandbox="allow-same-origin"></iframe>'
        + '</div>'
      : '';

    root.innerHTML =
      '<div class="lcw">'
      + '<div class="lcw-input-card">'
      + nameFieldHtml
      + '<div class="lcw-field">'
      +   '<label class="lcw-label" for="lcw-date">Birth date</label>'
      +   '<input type="date" class="lcw-input" id="lcw-date">'
      + '</div>'
      + '<button type="button" class="lcw-btn">Generate calendar</button>'
      + '</div>'

      + '<div class="lcw-output" hidden>'
      +   statsHtml
      +   canvasHtml
      +   emailPreviewHtml
      + '</div>'
      + '</div>';

    var nameInput = showNameField ? root.querySelector("#lcw-name") : null;
    var dateInput = root.querySelector("#lcw-date");
    var btn       = root.querySelector(".lcw-btn");
    var output    = root.querySelector(".lcw-output");
    var canvas    = showCanvas ? root.querySelector(".lcw-canvas") : null;
    var iframe    = showEmailPreview ? root.querySelector(".lcw-email-iframe") : null;

    function generate() {
      var birthStr = dateInput.value;
      if (!birthStr) { dateInput.focus(); return; }

      var stats = computeStats(birthStr);

      if (showStats) {
        root.querySelector('[data-stat="weeks-lived"]').textContent = stats.weeksLived.toLocaleString();
        root.querySelector('[data-stat="weeks-left"]').textContent  = stats.weeksLeft.toLocaleString();
        root.querySelector('[data-stat="years"]').textContent       = stats.yearsLived;
        root.querySelector('[data-stat="pct"]').textContent         = stats.pct + "%";
      }

      if (canvas) {
        drawCalendar(canvas, stats.weeksLived);
      }

      if (iframe) {
        var firstName = nameInput ? (nameInput.value || defaultName) : defaultName;
        iframe.srcdoc = buildEmailHtml(firstName, stats);
        iframe.onload = function () {
          try {
            var body = iframe.contentDocument.body;
            iframe.style.height = (body.scrollHeight + 32) + "px";
          } catch (_) {}
        };
      }

      output.hidden = false;
    }

    btn.addEventListener("click", generate);
    dateInput.addEventListener("keydown", function (e) { if (e.key === "Enter") generate(); });
    if (nameInput) nameInput.addEventListener("keydown", function (e) { if (e.key === "Enter") generate(); });
  }

  global.LifeCalWidget = { mount: mount };
})(window);
