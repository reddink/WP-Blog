import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  ANTHROPIC_API_KEY: z.string().min(1, "ANTHROPIC_API_KEY is required"),
  WP_BASE_URL: z.string().url("WP_BASE_URL must be a valid URL"),
  WP_USER: z.string().min(1, "WP_USER is required"),
  WP_APP_PASSWORD: z.string().min(1, "WP_APP_PASSWORD is required"),
  CLAUDE_DRAFT_MODEL: z.string().default("claude-opus-4-7"),
  CLAUDE_META_MODEL: z.string().default("claude-haiku-4-5-20251001"),
});

export type Config = z.infer<typeof EnvSchema>;

let cached: Config | undefined;

export function loadConfig(): Config {
  if (cached) return cached;
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}
