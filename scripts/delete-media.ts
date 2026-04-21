/**
 * Delete specific media items from WordPress.
 *
 * Safety guards (all active even with --no-confirm):
 *   1. IDs must be passed explicitly on the CLI. No globs, no "all orphaned"
 *      mode, no date-range filters. You pass IDs, we delete those IDs only.
 *   2. Filename guard: every ID is fetched first, and the item is REFUSED if
 *      its source_url filename does not start with `wp-blog-featured-` (the
 *      pattern this tool produces). One non-matching ID aborts the whole batch
 *      before any delete — no partial operation.
 *   3. In-use guard: re-checked at run time. If any target ID is currently
 *      the featured_media of any post (any status), the batch is refused.
 *   4. Interactive confirm on the total count (skippable with --no-confirm).
 *   5. --dry-run reports what WOULD be deleted and exits without mutating.
 *   6. Deletes use force=true (bypasses the WP trash — permanent).
 *
 * Usage:
 *   npx tsx scripts/delete-media.ts <id> [<id> ...]
 *   npx tsx scripts/delete-media.ts <ids> --dry-run
 *   npx tsx scripts/delete-media.ts <ids> --no-confirm
 */
import kleur from "kleur";
import { confirm } from "@inquirer/prompts";
import { loadConfig } from "../src/config.js";
import { wpFetch } from "../src/wp/client.js";

interface MediaItem {
  id: number;
  source_url: string;
  media_details?: { filesize?: number };
}

interface PostItem {
  id: number;
  featured_media: number;
}

const args = process.argv.slice(2);
const ids = args.filter((a) => !a.startsWith("--")).map(Number);
const dryRun = args.includes("--dry-run");
const noConfirm = args.includes("--no-confirm");

if (ids.length === 0 || ids.some((n) => !Number.isFinite(n) || n <= 0)) {
  console.error(
    "usage: npx tsx scripts/delete-media.ts <id> [<id> ...] [--dry-run] [--no-confirm]",
  );
  process.exit(1);
}

// Reject duplicates in input to avoid double-counted logs.
const uniqueIds = [...new Set(ids)];
if (uniqueIds.length !== ids.length) {
  console.log(kleur.yellow(`  (dedup: ${ids.length} args → ${uniqueIds.length} unique ids)`));
}

const cfg = loadConfig();

// --- 1. Fetch + filename guard ---
console.log(kleur.cyan(`→ verifying ${uniqueIds.length} media items and their filenames`));
interface Target {
  id: number;
  filename: string;
  sizeKb: number | null;
}
const candidates: Target[] = [];
const rejects: { id: number; reason: string }[] = [];

for (const id of uniqueIds) {
  try {
    const m = await wpFetch<MediaItem>(cfg, `/wp/v2/media/${id}`);
    const filename = m.source_url.split("/").pop() ?? m.source_url;
    if (!filename.startsWith("wp-blog-featured-")) {
      rejects.push({
        id,
        reason: `filename "${filename}" not from this tool — refused (only wp-blog-featured-* can be deleted)`,
      });
    } else {
      const sizeKb = m.media_details?.filesize
        ? Math.round(m.media_details.filesize / 1024)
        : null;
      candidates.push({ id, filename, sizeKb });
    }
  } catch (err) {
    rejects.push({
      id,
      reason: err instanceof Error ? err.message.slice(0, 120) : String(err),
    });
  }
}

// --- 2. In-use guard (re-checked at run time) ---
console.log(kleur.cyan("→ checking no target is the featured_media of any post"));
const inUse = new Set<number>();
for (const status of ["publish", "draft", "pending", "future", "private"]) {
  for (let page = 1; ; page += 1) {
    const batch = await wpFetch<PostItem[]>(cfg, "/wp/v2/posts", {
      query: { per_page: 100, page, status, _fields: "id,featured_media" },
    });
    for (const p of batch) if (p.featured_media > 0) inUse.add(p.featured_media);
    if (batch.length < 100) break;
  }
}
for (const c of candidates) {
  if (inUse.has(c.id)) {
    rejects.push({ id: c.id, reason: "currently in use as featured_media on a post — refused" });
  }
}

// --- 3. Report rejects and abort if any ---
if (rejects.length > 0) {
  console.log(kleur.red(`\n✗ ${rejects.length} target(s) rejected — aborting before any delete`));
  for (const r of rejects) console.log(`  ${r.id}: ${r.reason}`);
  process.exit(1);
}

// --- 4. Summary + confirm ---
console.log(kleur.bold(`\n${candidates.length} media to delete:`));
for (const t of candidates) {
  const size = t.sizeKb ? `${t.sizeKb}K` : "?";
  console.log(`  ${t.id.toString().padStart(5)}  ${size.padStart(5)}  ${t.filename}`);
}
const totalKb = candidates.reduce((s, t) => s + (t.sizeKb ?? 0), 0);
console.log(`  total: ${totalKb} KB`);

if (dryRun) {
  console.log(kleur.yellow("\n✗ --dry-run — nothing deleted"));
  process.exit(0);
}

if (!noConfirm) {
  console.log();
  const ok = await confirm({
    message: `Permanently delete ${candidates.length} media items? (force=true, bypasses WP trash — irreversible)`,
    default: false,
  });
  if (!ok) {
    console.log(kleur.yellow("aborted"));
    process.exit(0);
  }
}

// --- 5. Delete one-by-one ---
console.log(kleur.cyan("\n→ deleting"));
const failures: { id: number; error: string }[] = [];
for (const [i, t] of candidates.entries()) {
  const tag = `[${i + 1}/${candidates.length}]`;
  try {
    await wpFetch(cfg, `/wp/v2/media/${t.id}`, {
      method: "DELETE",
      query: { force: "true" },
    });
    console.log(`  ${tag} ${kleur.green("✓")} ${t.id}  ${t.filename}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message.slice(0, 120) : String(err);
    failures.push({ id: t.id, error: msg });
    console.log(`  ${tag} ${kleur.red("✗")} ${t.id}: ${msg}`);
  }
}

console.log();
if (failures.length === 0) {
  console.log(kleur.green(`✓ deleted ${candidates.length} media items`));
} else {
  console.log(
    kleur.yellow(`⚠ deleted ${candidates.length - failures.length}, ${failures.length} failed`),
  );
  process.exit(1);
}
