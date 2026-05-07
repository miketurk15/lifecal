// Returns an SVG of the life calendar grid for the given number of weeks lived.
// Used as <img src="..."> in the email so Gmail doesn't clip the message.
//
// URL format: /functions/v1/calendar-image?weeks=1467
//
// Deploy with --no-verify-jwt so email clients can fetch the image without auth.

const LIFESPAN_YEARS = 90;
const WEEKS_PER_YEAR = 52;
const TOTAL_WEEKS = LIFESPAN_YEARS * WEEKS_PER_YEAR;

const DOT = 5;        // dot diameter
const GAP = 4;        // gap between dots
const STEP = DOT + GAP;
const PAD = 2;        // outer padding
const LABEL_W = 36;   // reserved space on right for year labels

const COL_LIVED   = "#d45b7a";
const COL_CURRENT = "#1f1712";
const COL_FUTURE  = "#ede2d5"; // subtle warm beige — visible against #fffaf5 background
const COL_LABEL   = "#6b584a";

const GRID_W = WEEKS_PER_YEAR * STEP - GAP;
const GRID_H = LIFESPAN_YEARS * STEP - GAP;
const WIDTH  = GRID_W + PAD * 2 + LABEL_W;
const HEIGHT = GRID_H + PAD * 2;

function clampWeeks(input: string | null): number {
  const n = Number(input);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(Math.floor(n), TOTAL_WEEKS);
}

// Build a path string of all squares for one group of cells.
// Path is much more compact than per-cell elements.
function buildSquaresPath(predicate: (idx: number) => boolean): string {
  let d = "";
  for (let year = 0; year < LIFESPAN_YEARS; year++) {
    for (let week = 0; week < WEEKS_PER_YEAR; week++) {
      const idx = year * WEEKS_PER_YEAR + week;
      if (!predicate(idx)) continue;
      const x = PAD + week * STEP;
      const y = PAD + year * STEP;
      // Move-to absolute, then horizontal/vertical relative, close path
      d += `M${x},${y}h${DOT}v${DOT}h-${DOT}z`;
    }
  }
  return d;
}

function buildSvg(weeksLived: number): string {
  const lived   = buildSquaresPath((i) => i < weeksLived);
  const current = buildSquaresPath((i) => i === weeksLived);
  const future  = buildSquaresPath((i) => i > weeksLived);

  // Year labels every 10 years on the right side
  const labelX = PAD + GRID_W + 6;
  let labels = "";
  for (let year = 10; year <= LIFESPAN_YEARS; year += 10) {
    const labelY = PAD + (year - 1) * STEP + DOT / 2 + 4; // vertically center text
    labels += `<text x="${labelX}" y="${labelY}" font-family="Arial,Helvetica,sans-serif" font-size="11" font-weight="600" fill="${COL_LABEL}">${year}</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" shape-rendering="crispEdges">`
    + `<path fill="${COL_FUTURE}" d="${future}"/>`
    + `<path fill="${COL_LIVED}" d="${lived}"/>`
    + (current ? `<path fill="${COL_CURRENT}" d="${current}"/>` : "")
    + labels
    + `</svg>`;
}

Deno.serve((req: Request): Response => {
  const url = new URL(req.url);
  const weeksLived = clampWeeks(url.searchParams.get("weeks"));

  const svg = buildSvg(weeksLived);

  return new Response(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      // Short cache so updates propagate quickly during early launch
      "Cache-Control": "public, max-age=300",
      // CORS for browser-side preview tools
      "Access-Control-Allow-Origin": "*",
    },
  });
});
