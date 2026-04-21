/**
 * Refresh ONLY the featured image on an existing WP post.
 *
 * Reads the post's existing title and excerpt via REST, renders a new branded
 * featured image, uploads it, and PATCHes the post with `featured_media: <newId>`.
 * Nothing else — title, body, status, categories, tags, dates, Yoast meta — is
 * modified. The previous featured media is left in the library (orphaned, not
 * deleted) so the change is reversible.
 *
 * Eyebrow resolution: --eyebrow flag → post's primary category name → "Reddcoin Blog".
 *
 * Usage:
 *   npx tsx scripts/refresh-featured-image.ts <postId>
 *   npx tsx scripts/refresh-featured-image.ts <postId> --variant=colour
 *   npx tsx scripts/refresh-featured-image.ts <postId> --eyebrow="Release Notes"
 *   npx tsx scripts/refresh-featured-image.ts <postId> --dry-run     # render locally only
 *   npx tsx scripts/refresh-featured-image.ts <postId> --no-confirm  # skip the prompt
 */
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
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
const postIdArg = args.find((a) => !a.startsWith("--"));
const postId = Number(postIdArg);
const dryRun = args.includes("--dry-run");
const noConfirm = args.includes("--no-confirm");
const variantArg = args.find((a) => a.startsWith("--variant="))?.split("=")[1];
const variant: FrameVariant = variantArg === "colour" ? "colour" : "white";
const eyebrowFlag = args.find((a) => a.startsWith("--eyebrow="))?.split("=").slice(1).join("=");

if (!Number.isFinite(postId) || postId <= 0) {
  console.error(
    "usage: npx tsx scripts/refresh-featured-image.ts <postId> [--variant=white|colour] [--eyebrow=\"...\"] [--dry-run] [--no-confirm]",
  );
  process.exit(1);
}

const cfg = loadConfig();

console.log(kleur.cyan(`→ fetching post ${postId}`));
const post = await wpFetch<PostResponse>(cfg, `/wp/v2/posts/${postId}`, {
  query: { context: "edit" },
});

const title = stripTags(post.title.raw || post.title.rendered);
const excerpt = stripTags(post.excerpt.raw || post.excerpt.rendered);

let categoryName: string | undefined;
if (!eyebrowFlag && post.categories.length > 0) {
  const cats = await loadCategoryNames(cfg);
  categoryName = cats.get(post.categories[0]!);
}
const eyebrow = eyebrowFlag || (categoryName ? stripTags(categoryName) : undefined);
const eyebrowSource = eyebrowFlag ? "--eyebrow flag" : categoryName ? `category "${categoryName}"` : "default";

console.log(`  title:        ${title}`);
console.log(`  excerpt:      ${excerpt || kleur.dim("(none)")}`);
console.log(`  eyebrow:      ${eyebrow ?? kleur.dim("(default: Reddcoin Blog)")}  ${kleur.dim("← " + eyebrowSource)}`);
console.log(`  status:       ${post.status}`);
console.log(`  current feat: ${post.featured_media}`);
console.log(`  variant:      ${variant}`);
console.log(`  link:         ${post.link}`);

console.log(kleur.cyan("→ rendering new featured image"));
const localPath = await generateFeaturedImage({
  title,
  subtitle: excerpt || undefined,
  slug: post.slug,
  variant,
  ...(eyebrow ? { eyebrow } : {}),
});

if (dryRun) {
  // Save a copy somewhere predictable so the user can preview it before re-running.
  const previewPath = path.join(tmpdir(), `wp-blog-refresh-${post.slug}-${variant}.png`);
  const { copyFile } = await import("node:fs/promises");
  await copyFile(localPath, previewPath);
  console.log(kleur.green("✓ dry run — image rendered, nothing uploaded"));
  console.log(`  preview: ${previewPath}`);
  process.exit(0);
}

if (!noConfirm) {
  const ok = await confirm({
    message: `Replace featured image on "${title}" (post ${postId}, status=${post.status})?`,
    default: false,
  });
  if (!ok) {
    console.log(kleur.yellow("aborted — local image kept at:"), localPath);
    process.exit(0);
  }
}

console.log(kleur.cyan("→ uploading new featured image"));
const mediaId = await uploadFeaturedImage(
  localPath,
  { altText: title, caption: excerpt },
  cfg,
);
console.log(`  new media ID: ${mediaId}`);

console.log(kleur.cyan(`→ PATCH /wp/v2/posts/${postId}  { featured_media: ${mediaId} }`));
const updated = await wpFetch<PostResponse>(cfg, `/wp/v2/posts/${postId}`, {
  method: "POST",
  body: JSON.stringify({ featured_media: mediaId }),
});

console.log(kleur.green("✓ featured image swapped"));
console.log(`  old media: ${post.featured_media}  (left in library, not deleted)`);
console.log(`  new media: ${updated.featured_media}`);
console.log(
  `  edit URL:  https://www.reddcoin.com/wp-admin/post.php?post=${postId}&action=edit`,
);
console.log(`  permalink: ${updated.link}`);

// Suppress unused-warning on writeFile (pulled in for future expansion).
void writeFile;
