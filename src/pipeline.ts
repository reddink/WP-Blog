import kleur from "kleur";
import { loadConfig } from "./config.js";
import { loadBrief } from "./brief.js";
import { draftPost } from "./llm/draft.js";
import { generateMetadata } from "./llm/metadata.js";
import { generateFeaturedImage } from "./graphics/index.js";
import { archivePost } from "./archive.js";
import { previewAndConfirm } from "./preview.js";
import { uploadFeaturedImage } from "./wp/media.js";
import { createDraftPost } from "./wp/posts.js";
import { resolveTaxonomies } from "./wp/taxonomy.js";

export interface PipelineOptions {
  briefPath: string;
  dryRun: boolean;
  confirm: boolean;
}

export async function runPipeline(opts: PipelineOptions): Promise<void> {
  const cfg = loadConfig();

  console.log(kleur.cyan("→ loading brief"), opts.briefPath);
  const brief = await loadBrief(opts.briefPath);

  console.log(kleur.cyan("→ drafting post body"));
  const body = await draftPost(brief, cfg);

  console.log(kleur.cyan("→ generating metadata (title / excerpt / tags)"));
  const meta = await generateMetadata(brief, body, cfg);

  console.log(kleur.cyan("→ rendering featured image"));
  const imagePath = await generateFeaturedImage({
    title: meta.title,
    subtitle: meta.excerpt,
    slug: brief.slug,
    ...(brief.imageVariant ? { variant: brief.imageVariant } : {}),
    ...(brief.eyebrow ? { eyebrow: brief.eyebrow } : {}),
  });

  console.log(kleur.cyan("→ archiving to posts/"), brief.slug);
  const archive = await archivePost({ brief, body, meta, imagePath });

  if (opts.dryRun) {
    console.log(kleur.green("✓ dry run complete:"), archive.dir);
    return;
  }

  const ok = opts.confirm ? await previewAndConfirm({ brief, body, meta, imagePath }) : true;
  if (!ok) {
    console.log(kleur.yellow("✗ aborted by user — local archive kept at"), archive.dir);
    return;
  }

  console.log(kleur.cyan("→ resolving WordPress categories / tags"));
  const taxonomy = await resolveTaxonomies(meta, cfg);

  console.log(kleur.cyan("→ uploading featured image to WP media library"));
  const mediaId = await uploadFeaturedImage(
    imagePath,
    { altText: meta.title, caption: meta.excerpt },
    cfg,
  );

  console.log(kleur.cyan("→ creating WP draft post"));
  const draft = await createDraftPost({ body, meta, mediaId, taxonomy }, cfg);

  console.log(kleur.green("✓ draft created:"), draft.editUrl);
}
