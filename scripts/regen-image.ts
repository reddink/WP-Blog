/**
 * One-shot: re-render only the featured image for an existing post archive,
 * reusing the title and excerpt from posts/<slug>/meta.json. Skips Claude.
 *
 * Resolution order (for both variant and eyebrow):
 *   1. CLI flag (--variant / --eyebrow)
 *   2. brief front-matter (briefs/<slug>.md)
 *   3. default
 *
 * Usage:
 *   npx tsx scripts/regen-image.ts <slug>
 *   npx tsx scripts/regen-image.ts <slug> --variant=colour
 *   npx tsx scripts/regen-image.ts <slug> --eyebrow="Release Notes"
 *   npx tsx scripts/regen-image.ts <slug> --both
 */
import { readFile, copyFile, access } from "node:fs/promises";
import path from "node:path";
import { generateFeaturedImage } from "../src/graphics/index.js";
import type { FrameVariant } from "../src/graphics/templates.js";
import { loadBrief } from "../src/brief.js";

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--"));
const both = args.includes("--both");
const variantArg = args.find((a) => a.startsWith("--variant="))?.split("=")[1];
const eyebrowFlag = args.find((a) => a.startsWith("--eyebrow="))?.split("=").slice(1).join("=");

if (!slug) {
  console.error("usage: npx tsx scripts/regen-image.ts <slug> [--variant=white|colour] [--eyebrow=\"...\"] [--both]");
  process.exit(1);
}

const postDir = path.resolve("posts", slug);
const meta = JSON.parse(await readFile(path.join(postDir, "meta.json"), "utf8")) as {
  title: string;
  excerpt: string;
};

const briefPath = path.resolve("briefs", `${slug}.md`);
let briefVariant: FrameVariant | undefined;
let briefEyebrow: string | undefined;
try {
  await access(briefPath);
  const brief = await loadBrief(briefPath);
  briefVariant = brief.imageVariant;
  briefEyebrow = brief.eyebrow;
} catch {
  // brief file not present — fine, we just don't have a brief override
}

const variant: FrameVariant =
  variantArg === "colour" || variantArg === "white"
    ? variantArg
    : (briefVariant ?? "white");
const eyebrow = eyebrowFlag || briefEyebrow;
console.log(
  `variant: ${variant}` +
    (variantArg ? "  (from --variant)" : briefVariant ? "  (from brief)" : "  (default)"),
);
console.log(
  `eyebrow: ${eyebrow ?? "(default: Reddcoin Blog)"}` +
    (eyebrowFlag ? "  (from --eyebrow)" : briefEyebrow ? "  (from brief)" : "  (default)"),
);

console.log(`title:    ${meta.title}`);
console.log(`subtitle: ${meta.excerpt}`);

async function render(v: FrameVariant, dest: string) {
  const t0 = Date.now();
  const out = await generateFeaturedImage({
    title: meta.title,
    subtitle: meta.excerpt,
    slug,
    variant: v,
    ...(eyebrow ? { eyebrow } : {}),
  });
  await copyFile(out, dest);
  console.log(`  ${v.padEnd(6)} → ${dest}  (${Date.now() - t0}ms)`);
}

if (both) {
  await render("white", path.join(postDir, "featured.png"));
  await render("colour", path.join(postDir, "featured-colour.png"));
} else {
  await render(variant, path.join(postDir, "featured.png"));
}
