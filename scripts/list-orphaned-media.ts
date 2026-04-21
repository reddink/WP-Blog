/**
 * Identify media items uploaded by this tool that are no longer used as the
 * featured image of any post. Scope is strictly limited by filename — only
 * files matching `wp-blog-featured-*` (the pattern this tool produces) are
 * considered. Nothing outside that prefix is ever touched by this script.
 *
 * Read-only: lists and reports, does not delete. Deletion would be a separate
 * explicit script.
 *
 * Usage: npx tsx scripts/list-orphaned-media.ts
 */
import kleur from "kleur";
import { loadConfig } from "../src/config.js";
import { wpFetch } from "../src/wp/client.js";

interface MediaItem {
  id: number;
  date: string;
  source_url: string;
  mime_type: string;
  author: number;
  media_details?: { filesize?: number };
}

interface PostItem {
  id: number;
  title: { rendered: string };
  featured_media: number;
}

const cfg = loadConfig();

// --- 1. all media this tool uploaded ---
const ourMedia: MediaItem[] = [];
for (let page = 1; ; page += 1) {
  const batch = await wpFetch<MediaItem[]>(cfg, "/wp/v2/media", {
    query: { per_page: 100, page, search: "wp-blog-featured" },
  });
  ourMedia.push(...batch);
  if (batch.length < 100) break;
}

// --- 2. all posts' featured_media to know which of our uploads are in-use ---
const inUse = new Map<number, PostItem>(); // media id → post using it
for (const status of ["publish", "draft", "pending", "future", "private"]) {
  for (let page = 1; ; page += 1) {
    const batch = await wpFetch<PostItem[]>(cfg, "/wp/v2/posts", {
      query: { per_page: 100, page, status, _fields: "id,title,featured_media" },
    });
    for (const p of batch) if (p.featured_media > 0) inUse.set(p.featured_media, p);
    if (batch.length < 100) break;
  }
}

const orphaned = ourMedia.filter((m) => !inUse.has(m.id));
const active = ourMedia.filter((m) => inUse.has(m.id));

console.log(kleur.bold(`\nWP-Blog uploads (wp-blog-featured-*): ${ourMedia.length} total`));
console.log(`  ${kleur.green("in use as featured_media")}: ${active.length}`);
console.log(`  ${kleur.yellow("orphaned")}:                ${orphaned.length}`);

const totalBytes = orphaned.reduce((sum, m) => sum + (m.media_details?.filesize ?? 0), 0);
console.log(`  orphaned disk footprint: ${(totalBytes / 1024).toFixed(0)} KB\n`);

console.log(kleur.bold("In-use (kept):"));
for (const m of active) {
  const p = inUse.get(m.id)!;
  const filename = m.source_url.split("/").pop() ?? m.source_url;
  console.log(`  ${kleur.green("●")} ${m.id.toString().padStart(5)}  post ${p.id}  ${filename}`);
}

console.log(kleur.bold("\nOrphaned (safe to delete):"));
console.log(kleur.dim(`  ${"id".padStart(5)}  ${"uploaded".padEnd(19)}  ${"size".padStart(7)}  filename`));
for (const m of orphaned.sort((a, b) => a.date.localeCompare(b.date))) {
  const filename = m.source_url.split("/").pop() ?? m.source_url;
  const kb = m.media_details?.filesize ? `${(m.media_details.filesize / 1024).toFixed(0)}K` : "?";
  console.log(`  ${kleur.yellow("○")} ${m.id.toString().padStart(5)}  ${m.date.replace("T", " ").slice(0, 19)}  ${kb.padStart(5)}  ${filename}`);
}

console.log(
  kleur.dim(
    `\nTo delete these IDs explicitly: ${orphaned.map((m) => m.id).join(" ") || "(none)"}`,
  ),
);
