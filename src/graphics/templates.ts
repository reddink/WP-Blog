import type { BrandAssets } from "./render.js";

export type FrameVariant = "white" | "colour";

export interface BlogFeaturedInput {
  title: string;
  subtitle: string | undefined;
  eyebrow: string | undefined;
  variant: FrameVariant | undefined;
  /** Used to deterministically pick a pinwheel-derived gradient accent. */
  slug: string | undefined;
}

/**
 * Pinwheel-derived palette: every entry is a fill colour pulled from
 * ReddCoin-Pinwheel-CLR-256.svg, skipping black, white, and the dull grey.
 * Used for the bottom-right gradient accent in the white variant so
 * different posts get visibly different background warmth.
 */
const PINWHEEL_PALETTE = [
  "#008fc5", // teal blue
  "#00aeef", // bright cyan
  "#54b948", // kelly green
  "#8dc63f", // yellow-green
  "#e31b23", // Reddcoin red (the current default)
  "#f04d3c", // coral
  "#fdbb30", // gold
  "#ffd200", // yellow
] as const;

function hashSlug(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function pickAccent(slug: string | undefined): string {
  if (!slug) return "#E30613";
  const i = hashSlug(slug) % PINWHEEL_PALETTE.length;
  return PINWHEEL_PALETTE[i]!;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function truncate(s: string, n: number): string {
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const lastSpace = cut.lastIndexOf(" ");
  const trimmed = lastSpace > n * 0.6 ? cut.slice(0, lastSpace) : cut;
  return trimmed.trimEnd().replace(/[.,;:!?\-—]+$/, "") + "…";
}

/**
 * Auto-fit headline size by character count. Brand template uses 72px for
 * a ~30-char headline; longer titles step down so they don't blow past the
 * 1200×630 safe area.
 */
function headlineFontSize(title: string): number {
  const len = title.length;
  if (len <= 32) return 72;
  if (len <= 50) return 60;
  if (len <= 70) return 50;
  return 42;
}

/**
 * Blog featured image — landscape 1200×630 (Open Graph / Twitter / Yoast).
 * Reuses the brand kit's shared frame: gradient bg, white pinwheel watermark,
 * logo lockup bottom-left, "The Social Currency" tagline bottom-right.
 */
export function blogFeaturedHtml(
  input: BlogFeaturedInput,
  assets: BrandAssets,
  width = 1200,
  height = 630,
): string {
  const eyebrow = escapeHtml(input.eyebrow ?? "Reddcoin Blog");
  const title = escapeHtml(input.title);
  const subtitle = input.subtitle ? escapeHtml(truncate(input.subtitle, 140)) : "";
  const headline = headlineFontSize(input.title);

  const variant: FrameVariant = input.variant ?? "white";
  const pwSvg = variant === "colour" ? assets.pinwheelCLR : assets.pinwheelWhite;
  const pwOpacity = variant === "colour" ? 0.35 : 0.12;
  const pwFilter = variant === "colour" ? "none" : "blur(1px)";

  // Colour variant already has a vivid watermark — leave its gradient on
  // brand red. White variant is mostly dark, so vary the bottom-right glow
  // by slug to give each post a subtly different background.
  const accent = variant === "white" ? pickAccent(input.slug) : "#E30613";
  const gradient = `linear-gradient(135deg, #0D0D0D 0%, #1A1A1A 60%, ${accent} 140%)`;

  const pwSize = Math.round(Math.max(width, height) * 1.4);
  const pwRight = -Math.round(pwSize * 0.25);
  const pwTop = -Math.round(pwSize * 0.15);

  return `<!DOCTYPE html><html><head><style>
    ${assets.fontFaceCss}
    html, body {
      margin: 0; padding: 0;
      width: ${width}px; height: ${height}px;
      overflow: hidden;
      font-family: 'Goldplay', sans-serif;
    }
    .bg { position: absolute; inset: 0; background: ${gradient}; }
    .pw-deco {
      position: absolute;
      width: ${pwSize}px; height: ${pwSize}px;
      right: ${pwRight}px; top: ${pwTop}px;
      opacity: ${pwOpacity};
      transform: rotate(-12deg);
      filter: ${pwFilter};
    }
    .pw-deco svg { width: 100%; height: 100%; display: block; }
    .content {
      position: absolute; inset: 0;
      padding: 60px;
      box-sizing: border-box;
      color: #FFFFFF;
      display: flex; flex-direction: column; justify-content: center;
    }
    .eyebrow {
      font-family: 'Rubik', 'Goldplay', sans-serif;
      font-size: 26px;
      font-weight: 600;
      color: ${accent};
      letter-spacing: 0.15em;
      text-transform: uppercase;
      margin-bottom: 22px;
    }
    .headline {
      font-weight: 700;
      font-size: ${headline}px;
      line-height: 1.05;
      letter-spacing: -0.02em;
      color: #FFFFFF;
      margin: 0;
      max-width: ${width - 220}px;
    }
    .supporting {
      font-weight: 400;
      font-size: 30px;
      line-height: 1.4;
      color: rgba(255,255,255,0.82);
      margin: 32px 0 0;
      max-width: ${width - 220}px;
    }
    .logo-corner {
      position: absolute;
      left: 60px; bottom: 60px;
      height: 56px;
    }
    .logo-corner svg { height: 100%; width: auto; display: block; }
    .tagline-corner {
      position: absolute;
      right: 60px; bottom: 60px;
      font-weight: 500;
      font-size: 18px;
      color: rgba(255,255,255,0.7);
    }
  </style></head><body>
    <div class="bg"></div>
    <div class="pw-deco">${pwSvg}</div>
    <div class="content">
      <div class="eyebrow">${eyebrow}</div>
      <h1 class="headline">${title}</h1>
      ${subtitle ? `<p class="supporting">${subtitle}</p>` : ""}
    </div>
    <div class="logo-corner">${assets.logoWhite}</div>
    <div class="tagline-corner">The Social Currency</div>
  </body></html>`;
}
