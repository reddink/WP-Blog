/**
 * Batch version of refresh-featured-image: renders new featured images for a
 * list of WP posts and (optionally) swaps `featured_media` on each. Nothing
 * else is modified.
 *
 * Workflow:
 *   1. Fetch each post (title + excerpt) via REST.
 *   2. Render all featured images locally (sequentially, 1200×630 PNG each).
 *   3. With --dry-run: stop, write previews to samples/batch-refresh/, exit.
 *   4. Otherwise: ask one confirm, then upload + PATCH each post in order.
 *
 * Old featured media is left in the library (orphaned, not deleted).
 *
 * Usage:
 *   npx tsx scripts/batch-refresh-featured-images.ts <id1> <id2> ...
 *   npx tsx scripts/batch-refresh-featured-images.ts <ids> --dry-run
 *   npx tsx scripts/batch-refresh-featured-images.ts <ids> --variant=colour
 *   npx tsx scripts/batch-refresh-featured-images.ts <ids> --no-confirm
 */
import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import kleur from "kleur";
import { confirm } from "@inquirer/prompts";
import { loadConfig } from "../src/config.js";
import { wpFetch } from "../src/wp/client.js";
import { uploadFeaturedImage } from "../src/wp/media.js";
import { loadCategoryNames } from "../src/wp/taxonomy.js";
import { generateFeaturedImage } from "../src/graphics/index.js";
import type { FrameVariant } from "../src/graphics/templates.js";
import { stripTags } from "../src/util.js";

interface PostResponse {
  id: number;
  slug: string;
  status: string;
  link: string;
  featured_media: number;
  categories: number[];
  title: { raw: string; rendered: string };
  excerpt: { raw: string; rendered: string };
}

const args = process.argv.slice(2);
const postIds = args.filter((a) => !a.startsWith("--")).map(Number);
const dryRun = args.includes("--dry-run");
const noConfirm = args.includes("--no-confirm");
const variantArg = args.find((a) => a.startsWith("--variant="))?.split("=")[1];
const variant: FrameVariant = variantArg === "colour" ? "colour" : "white";
const eyebrowFlag = args.find((a) => a.startsWith("--eyebrow="))?.split("=").slice(1).join("=");

if (postIds.length === 0 || postIds.some((n) => !Number.isFinite(n) || n <= 0)) {
  console.error(
    "usage: npx tsx scripts/batch-refresh-featured-images.ts <id1> <id2> ... [--variant=white|colour] [--eyebrow=\"...\"] [--dry-run] [--no-confirm]",
  );
  process.exit(1);
}

const cfg = loadConfig();
const PREVIEW_DIR = path.resolve("samples", "batch-refresh");
await mkdir(PREVIEW_DIR, { recursive: true });

// Pre-fetch category id→name lookup once if any post might need it (i.e. no
// global --eyebrow override). loadCategoryNames is itself cached.
const cats = eyebrowFlag ? null : await loadCategoryNames(cfg);

interface Job {
  postId: number;
  post: PostResponse;
  title: string;
  excerpt: string;
  eyebrow: string | undefined;
  imagePath: string;
  previewPath: string;
}

console.log(kleur.cyan(`→ phase 1: fetching ${postIds.length} posts and rendering images locally`));
const jobs: Job[] = [];
for (const postId of postIds) {
  const post = await wpFetch<PostResponse>(cfg, `/wp/v2/posts/${postId}`, {
    query: { context: "edit" },
  });
  const title = stripTags(post.title.raw || post.title.rendered);
  const excerpt = stripTags(post.excerpt.raw || post.excerpt.rendered);

  // eyebrow: --eyebrow flag → post's first category name → default
  const categoryName = !eyebrowFlag && cats && post.categories[0] ? cats.get(post.categories[0]) : undefined;
  const eyebrow = eyebrowFlag || (categoryName ? stripTags(categoryName) : undefined);

  const imagePath = await generateFeaturedImage({
    title,
    subtitle: excerpt || undefined,
    slug: post.slug,
    variant,
    ...(eyebrow ? { eyebrow } : {}),
  });
  const previewPath = path.join(PREVIEW_DIR, `post-${postId}-${variant}.png`);
  await copyFile(imagePath, previewPath);
  const eyebrowDisplay = eyebrow ?? kleur.dim("(default)");
  console.log(
    `  [${postId}] ${kleur.dim(post.status.padEnd(8))} ${title.slice(0, 38).padEnd(38)} ${kleur.magenta(eyebrowDisplay.padEnd(20))} → ${path.relative(process.cwd(), previewPath)}`,
  );
  jobs.push({ postId, post, title, excerpt, eyebrow, imagePath, previewPath });
}

if (dryRun) {
  console.log(kleur.green("\n✓ dry run complete — review previews under samples/batch-refresh/, then re-run without --dry-run"));
  process.exit(0);
}

if (!noConfirm) {
  console.log();
  const ok = await confirm({
    message: `Push ${jobs.length} new featured images to WordPress (variant=${variant})?`,
    default: false,
  });
  if (!ok) {
    console.log(kleur.yellow("aborted — local previews kept under samples/batch-refresh/"));
    process.exit(0);
  }
}

console.log(kleur.cyan(`\n→ phase 2: uploading + PATCHing ${jobs.length} posts`));
const failures: { postId: number; error: string }[] = [];
for (const [idx, j] of jobs.entries()) {
  const tag = `[${idx + 1}/${jobs.length}] post ${j.postId}`;
  try {
    const mediaId = await uploadFeaturedImage(
      j.imagePath,
      { altText: j.title, caption: j.excerpt },
      cfg,
    );
    await wpFetch(cfg, `/wp/v2/posts/${j.postId}`, {
      method: "POST",
      body: JSON.stringify({ featured_media: mediaId }),
    });
    console.log(
      `  ${tag} ${kleur.green("✓")} ${j.title.slice(0, 50).padEnd(50)} ${j.post.featured_media} → ${mediaId}`,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    failures.push({ postId: j.postId, error: msg });
    console.log(`  ${tag} ${kleur.red("✗")} ${msg.slice(0, 80)}`);
  }
}

console.log();
if (failures.length === 0) {
  console.log(kleur.green(`✓ all ${jobs.length} posts updated`));
} else {
  console.log(
    kleur.yellow(`⚠ ${jobs.length - failures.length} succeeded, ${failures.length} failed`),
  );
  for (const f of failures) console.log(`  - post ${f.postId}: ${f.error}`);
  process.exit(1);
}
