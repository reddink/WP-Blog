import type { Brief } from "../brief.js";
import type { Config } from "../config.js";
import { buildCachedSystem, getClient, loadDraftSystemPrompt, loadStyleGuide } from "./client.js";

export async function draftPost(brief: Brief, cfg: Config): Promise<string> {
  const client = getClient(cfg);
  const [systemPrompt, styleGuide] = await Promise.all([
    loadDraftSystemPrompt(),
    loadStyleGuide(),
  ]);

  const userMessage = renderBriefForLLM(brief);

  const resp = await client.messages.create({
    model: cfg.CLAUDE_DRAFT_MODEL,
    max_tokens: 4096,
    system: buildCachedSystem(systemPrompt, styleGuide),
    messages: [{ role: "user", content: userMessage }],
  });

  const parts: string[] = [];
  for (const block of resp.content) {
    if (block.type === "text") parts.push(block.text);
  }
  const text = parts.join("\n").trim();

  if (!text) throw new Error("Claude returned an empty draft");
  return text;
}

function renderBriefForLLM(brief: Brief): string {
  const lines = [
    `<brief>`,
    `<working_title>${brief.workingTitle}</working_title>`,
    brief.audience ? `<audience>${brief.audience}</audience>` : "",
    brief.angle ? `<angle>${brief.angle}</angle>` : "",
    brief.links.length ? `<links>\n${brief.links.map((l) => `  - ${l}`).join("\n")}\n</links>` : "",
    brief.mustMention.length
      ? `<must_mention>\n${brief.mustMention.map((m) => `  - ${m}`).join("\n")}\n</must_mention>`
      : "",
    `<notes>\n${brief.notes}\n</notes>`,
    `</brief>`,
    ``,
    `Write the full blog post in Markdown. Do not include front-matter or a top-level H1 (the title is set separately). Start with the lede paragraph.`,
  ];
  return lines.filter(Boolean).join("\n");
}
