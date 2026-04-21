import type { Brief } from "../brief.js";
import type { Config } from "../config.js";
import { z } from "zod";
import { buildCachedSystem, getClient, loadStyleGuide } from "./client.js";

const MetadataSchema = z.object({
  title: z.string().min(1).max(80),
  excerpt: z.string().min(40).max(280),
  meta_title: z.string().min(1).max(70),
  meta_description: z.string().min(40).max(160),
  focus_keyword: z.string().min(1).max(60),
  suggested_tags: z.array(z.string().min(1)).max(10),
  suggested_categories: z.array(z.string().min(1)).max(3),
});

export type PostMetadata = z.infer<typeof MetadataSchema>;

const SYSTEM = `You generate publication-ready metadata for a Reddcoin blog post. Always respond with a single JSON object matching the schema you are given. No commentary, no markdown fences.`;

export async function generateMetadata(
  brief: Brief,
  body: string,
  cfg: Config,
): Promise<PostMetadata> {
  const client = getClient(cfg);
  const styleGuide = await loadStyleGuide();

  const userMessage = `<brief_working_title>${brief.workingTitle}</brief_working_title>
<post_body>
${body}
</post_body>

Return JSON with these fields:
{
  "title":              string  // <= 80 chars, final headline (improve on working_title if needed)
  "excerpt":            string  // 40-280 chars, one or two sentences for archives / social cards
  "meta_title":         string  // <= 70 chars, SEO meta title (Yoast)
  "meta_description":   string  // 40-160 chars, SEO meta description (Yoast)
  "focus_keyword":      string  // primary SEO keyword phrase
  "suggested_tags":     string[]// up to 10 short tags, lower-case
  "suggested_categories": string[] // up to 3 category names from the brief or sensible defaults
}`;

  const resp = await client.messages.create({
    model: cfg.CLAUDE_META_MODEL,
    max_tokens: 1024,
    system: buildCachedSystem(SYSTEM, styleGuide),
    messages: [{ role: "user", content: userMessage }],
  });

  const parts: string[] = [];
  for (const block of resp.content) {
    if (block.type === "text") parts.push(block.text);
  }
  const text = parts.join("").trim();

  let raw: unknown;
  try {
    raw = JSON.parse(stripCodeFence(text));
  } catch {
    throw new Error(`Metadata response was not valid JSON:\n${text}`);
  }
  return MetadataSchema.parse(raw);
}

function stripCodeFence(s: string): string {
  return s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "");
}
