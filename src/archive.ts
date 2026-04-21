import { copyFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Brief } from "./brief.js";
import type { PostMetadata } from "./llm/metadata.js";

export interface ArchiveInput {
  brief: Brief;
  body: string;
  meta: PostMetadata;
  imagePath: string;
}

export interface ArchiveResult {
  dir: string;
  postPath: string;
  imagePath: string;
  metaPath: string;
}

export async function archivePost(input: ArchiveInput): Promise<ArchiveResult> {
  const dir = path.resolve("posts", input.brief.slug);
  await mkdir(dir, { recursive: true });

  const postPath = path.join(dir, "post.md");
  const imagePath = path.join(dir, "featured.png");
  const metaPath = path.join(dir, "meta.json");

  const frontMatter = [
    "---",
    `slug: ${input.brief.slug}`,
    `title: ${jsonString(input.meta.title)}`,
    `excerpt: ${jsonString(input.meta.excerpt)}`,
    `generated_at: ${new Date().toISOString()}`,
    `source_brief: ${path.relative(path.resolve(), input.brief.sourcePath)}`,
    "---",
    "",
  ].join("\n");

  await Promise.all([
    writeFile(postPath, frontMatter + input.body + "\n", "utf8"),
    copyFile(input.imagePath, imagePath),
    writeFile(metaPath, JSON.stringify(input.meta, null, 2) + "\n", "utf8"),
  ]);

  return { dir, postPath, imagePath, metaPath };
}

function jsonString(s: string): string {
  return JSON.stringify(s);
}
