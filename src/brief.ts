import { readFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { z } from "zod";

const BriefFrontMatter = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/, "slug must be kebab-case"),
  working_title: z.string().min(1),
  audience: z.string().optional(),
  angle: z.string().optional(),
  links: z.array(z.string().url()).optional(),
  must_mention: z.array(z.string()).optional(),
  category_hints: z.array(z.string()).optional(),
  tag_hints: z.array(z.string()).optional(),
  image_variant: z.enum(["white", "colour"]).optional(),
  eyebrow: z.string().min(1).max(40).optional(),
});

export interface Brief {
  slug: string;
  workingTitle: string;
  audience: string | undefined;
  angle: string | undefined;
  links: string[];
  mustMention: string[];
  categoryHints: string[];
  tagHints: string[];
  imageVariant: "white" | "colour" | undefined;
  eyebrow: string | undefined;
  notes: string;
  sourcePath: string;
}

export async function loadBrief(briefPath: string): Promise<Brief> {
  const abs = path.resolve(briefPath);
  const raw = await readFile(abs, "utf8");
  const parsed = matter(raw);
  const fm = BriefFrontMatter.safeParse(parsed.data);
  if (!fm.success) {
    const issues = fm.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid brief front-matter in ${briefPath}:\n${issues}`);
  }
  return {
    slug: fm.data.slug,
    workingTitle: fm.data.working_title,
    audience: fm.data.audience,
    angle: fm.data.angle,
    links: fm.data.links ?? [],
    mustMention: fm.data.must_mention ?? [],
    categoryHints: fm.data.category_hints ?? [],
    tagHints: fm.data.tag_hints ?? [],
    imageVariant: fm.data.image_variant,
    eyebrow: fm.data.eyebrow,
    notes: parsed.content.trim(),
    sourcePath: abs,
  };
}
