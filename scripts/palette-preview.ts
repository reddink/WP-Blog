/**
 * Render sample featured images for a list of slugs to demonstrate the
 * slug-driven gradient accent palette. Output goes to samples/palette/.
 *
 * Usage:
 *   npx tsx scripts/palette-preview.ts                     # built-in sample slugs
 *   npx tsx scripts/palette-preview.ts slug-a slug-b ...   # custom slugs
 */
import path from "node:path";
import { mkdir } from "node:fs/promises";
import { loadBrandAssets, renderToPng } from "../src/graphics/render.js";
import { blogFeaturedHtml } from "../src/graphics/templates.js";

const OUT_DIR = path.resolve("samples", "palette");
const args = process.argv.slice(2);
const slugArgs = args.filter((a) => !a.startsWith("--"));
const eyebrowFlag = args.find((a) => a.startsWith("--eyebrow="))?.split("=").slice(1).join("=");

const samples = slugArgs.length
  ? slugArgs
  : [
      "security-is-the-best-practice",
      "reddcoin-4-22-9-release-2",
      "project-update-october-2025",
      "project-update-september-2025",
      "xeggex-shutting-down",
      "posv-explained",
      "reddid-launch",
      "community-spotlight",
    ];

await mkdir(OUT_DIR, { recursive: true });

const assets = await loadBrandAssets();
for (const slug of samples) {
  const html = blogFeaturedHtml(
    {
      title: `Sample — ${slug}`,
      subtitle: "Same template, slug-driven gradient accent",
      eyebrow: eyebrowFlag ?? "Palette demo",
      variant: "white",
      slug,
    },
    assets,
    1200,
    630,
  );
  const out = path.join(OUT_DIR, `palette-${slug}.png`);
  await renderToPng({ html, width: 1200, height: 630, outputPath: out });
  console.log(`  ${slug.padEnd(36)} → ${path.relative(process.cwd(), out)}`);
}
