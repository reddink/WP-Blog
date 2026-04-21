/**
 * Push an already-archived post (posts/<slug>/) to WordPress as a draft.
 * Reuses the body, meta, and featured image already on disk — no Claude calls,
 * no graphics regeneration. Useful when you've reviewed the dry-run output and
 * just want to publish exactly what you saw.
 *
 * Usage: npx tsx scripts/publish-from-archive.ts <slug>
 */
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import kleur from "kleur";
import matter from "gray-matter";
import { loadConfig } from "../src/config.js";
import type { PostMetadata } from "../src/llm/metadata.js";
import { uploadFeaturedImage } from "../src/wp/media.js";
import { resolveTaxonomies } from "../src/wp/taxonomy.js";
import { createDraftPost } from "../src/wp/posts.js";

const slug = process.argv[2];
if (!slug) {
  console.error("usage: npx tsx scripts/publish-from-archive.ts <slug>");
  process.exit(1);
}

const cfg = loadConfig();
const dir = path.resolve("posts", slug);
const postPath = path.join(dir, "post.md");
const metaPath = path.join(dir, "meta.json");
const imagePath = path.join(dir, "featured.png");

await access(postPath);
await access(metaPath);
await access(imagePath);

const meta = JSON.parse(await readFile(metaPath, "utf8")) as PostMetadata;
const parsed = matter(await readFile(postPath, "utf8"));
const body = parsed.content.trim();

console.log(kleur.cyan("→ archive loaded"), dir);
console.log(`  title:    ${meta.title}`);
console.log(`  excerpt:  ${meta.excerpt}`);
console.log(`  body:     ${body.length} chars`);
console.log(`  image:    ${imagePath}`);

console.log(kleur.cyan("→ resolving WP categories / tags"));
const taxonomy = await resolveTaxonomies(meta, cfg);
console.log(`  category IDs: ${taxonomy.categoryIds.join(", ") || "(none)"}`);
console.log(`  tag IDs:      ${taxonomy.tagIds.join(", ")}`);

console.log(kleur.cyan("→ uploading featured image to WP media library"));
const mediaId = await uploadFeaturedImage(
  imagePath,
  { altText: meta.title, caption: meta.excerpt },
  cfg,
);
console.log(`  media ID: ${mediaId}`);

console.log(kleur.cyan("→ creating WP draft post"));
const draft = await createDraftPost({ body, meta, mediaId, taxonomy }, cfg);
console.log(kleur.green("✓ draft created"));
console.log(`  edit URL:  ${draft.editUrl}`);
console.log(`  permalink: ${draft.link}`);
