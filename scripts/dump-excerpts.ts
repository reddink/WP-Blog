/**
 * Dump current title + excerpt for a list of WP posts to a markdown file.
 * Output goes to samples/excerpts-audit.md by default. Use this to audit and
 * hand-tidy excerpts in wp-admin before refreshing featured images.
 *
 * Usage:
 *   npx tsx scripts/dump-excerpts.ts <id1> <id2> ...
 *   npx tsx scripts/dump-excerpts.ts <ids> --out=path/to/file.md
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import kleur from "kleur";
import { loadConfig } from "../src/config.js";
import { wpFetch } from "../src/wp/client.js";
import { stripTags } from "../src/util.js";

interface PostResponse {
  id: number;
  slug: string;
  status: string;
  link: string;
  title: { raw: string; rendered: string };
  excerpt: { raw: string; rendered: string };
  categories: number[];
}

const args = process.argv.slice(2);
const postIds = args.filter((a) => !a.startsWith("--")).map(Number);
const outArg = args.find((a) => a.startsWith("--out="))?.split("=")[1];
const outPath = path.resolve(outArg ?? "samples/excerpts-audit.md");

if (postIds.length === 0 || postIds.some((n) => !Number.isFinite(n) || n <= 0)) {
  console.error("usage: npx tsx scripts/dump-excerpts.ts <id1> <id2> ... [--out=path/to/file.md]");
  process.exit(1);
}

const cfg = loadConfig();

const lines: string[] = [
  `# Excerpts audit — ${new Date().toISOString().slice(0, 10)}`,
  ``,
  `${postIds.length} post${postIds.length === 1 ? "" : "s"}. Edit excerpts in wp-admin (each section has the edit URL).`,
  ``,
];

for (const postId of postIds) {
  const post = await wpFetch<PostResponse>(cfg, `/wp/v2/posts/${postId}`, {
    query: { context: "edit" },
  });
  const title = stripTags(post.title.raw || post.title.rendered);
  const excerptRaw = post.excerpt.raw || "";
  const excerptCleaned = stripTags(post.excerpt.raw || post.excerpt.rendered);
  const editUrl = `${cfg.WP_BASE_URL.replace(/\/$/, "")}/wp-admin/post.php?post=${postId}&action=edit`;

  lines.push(`## ${title}`);
  lines.push(``);
  lines.push(`- **ID:** \`${post.id}\``);
  lines.push(`- **Slug:** \`${post.slug}\``);
  lines.push(`- **Status:** ${post.status}`);
  lines.push(`- **Permalink:** ${post.link}`);
  lines.push(`- **Edit:** ${editUrl}`);
  lines.push(`- **Length:** ${excerptCleaned.length} chars (after entity decode + emoji strip)`);
  lines.push(``);
  lines.push(`### Current excerpt — raw (as stored in WP)`);
  lines.push("```");
  lines.push(excerptRaw.trim() || "(empty)");
  lines.push("```");
  lines.push(``);
  lines.push(`### Current excerpt — what would render in the featured image`);
  lines.push("```");
  lines.push(excerptCleaned || "(empty)");
  lines.push("```");
  lines.push(``);
  lines.push(`### Suggested rewrite (fill in below, then update in wp-admin)`);
  lines.push("```");
  lines.push("");
  lines.push("```");
  lines.push(``);
  lines.push(`---`);
  lines.push(``);
  console.log(`  ${kleur.cyan(post.id)} ${title.slice(0, 50)}  (${excerptCleaned.length} chars)`);
}

await mkdir(path.dirname(outPath), { recursive: true });
await writeFile(outPath, lines.join("\n"), "utf8");
console.log(`\n${kleur.green("✓")} written: ${path.relative(process.cwd(), outPath)}`);
