import Anthropic from "@anthropic-ai/sdk";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Config } from "../config.js";

let client: Anthropic | undefined;

export function getClient(cfg: Config): Anthropic {
  if (!client) {
    client = new Anthropic({ apiKey: cfg.ANTHROPIC_API_KEY });
  }
  return client;
}

export async function loadStyleGuide(): Promise<string> {
  return readFile(path.resolve("prompts/style-guide.md"), "utf8");
}

export async function loadDraftSystemPrompt(): Promise<string> {
  return readFile(path.resolve("prompts/draft-system.md"), "utf8");
}

/**
 * Build a system prompt array with the style guide marked as cacheable.
 * The style guide is sent on every request and is identical across runs,
 * so prompt caching gives a large cost / latency win.
 */
export function buildCachedSystem(systemPrompt: string, styleGuide: string) {
  return [
    { type: "text" as const, text: systemPrompt },
    {
      type: "text" as const,
      text: `<style-guide>\n${styleGuide}\n</style-guide>`,
      cache_control: { type: "ephemeral" as const },
    },
  ];
}
