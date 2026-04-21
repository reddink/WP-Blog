import { confirm } from "@inquirer/prompts";
import kleur from "kleur";
import type { Brief } from "./brief.js";
import type { PostMetadata } from "./llm/metadata.js";

export interface PreviewInput {
  brief: Brief;
  body: string;
  meta: PostMetadata;
  imagePath: string;
}

export async function previewAndConfirm(input: PreviewInput): Promise<boolean> {
  const { meta, body, imagePath } = input;

  console.log();
  console.log(kleur.bold().underline("Preview"));
  console.log(kleur.bold("Title:        "), meta.title);
  console.log(kleur.bold("Slug:         "), input.brief.slug);
  console.log(kleur.bold("Excerpt:      "), meta.excerpt);
  console.log(kleur.bold("Meta title:   "), meta.meta_title);
  console.log(kleur.bold("Meta desc:    "), meta.meta_description);
  console.log(kleur.bold("Focus keyword:"), meta.focus_keyword);
  console.log(kleur.bold("Categories:   "), meta.suggested_categories.join(", ") || kleur.dim("(none)"));
  console.log(kleur.bold("Tags:         "), meta.suggested_tags.join(", ") || kleur.dim("(none)"));
  console.log(kleur.bold("Image:        "), imagePath);
  console.log();
  console.log(kleur.bold().underline("Body"));
  console.log(body);
  console.log();

  return confirm({
    message: "Push as a draft to www.reddcoin.com?",
    default: false,
  });
}
