#!/usr/bin/env node
import { Command } from "commander";
import kleur from "kleur";
import { runPipeline } from "./pipeline.js";

const program = new Command();

program
  .name("wp-blog")
  .description("Generate Reddcoin blog posts from a Markdown brief and publish as drafts")
  .version("0.1.0");

program
  .command("generate")
  .description("Generate a post from a brief and (optionally) push as a draft to WordPress")
  .argument("<brief>", "path to a brief markdown file (e.g. briefs/my-post.md)")
  .option("--dry-run", "generate and archive locally, skip WordPress upload", false)
  .option("--no-confirm", "skip the interactive confirm step (only valid with --dry-run)")
  .action(async (briefPath: string, opts: { dryRun: boolean; confirm: boolean }) => {
    try {
      await runPipeline({
        briefPath,
        dryRun: opts.dryRun,
        confirm: opts.confirm,
      });
    } catch (err) {
      console.error(kleur.red("✗ Pipeline failed:"), err instanceof Error ? err.message : err);
      process.exitCode = 1;
    }
  });

program.parseAsync(process.argv);
