import { access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import kleur from "kleur";
import { loadBrandAssets, renderToPng } from "./render.js";
import { blogFeaturedHtml, type FrameVariant } from "./templates.js";

export interface FeaturedImageOptions {
  title: string;
  subtitle?: string;
  slug: string;
  eyebrow?: string;
  variant?: FrameVariant;
}

const FEATURED_WIDTH = 1200;
const FEATURED_HEIGHT = 630;

/**
 * Render a 1200×630 branded featured image for a blog post.
 * If `GRAPHICS_STUB_PATH` is set in env, that file is returned instead — useful
 * during development when you don't want to spin up Chromium per run.
 */
export async function generateFeaturedImage(opts: FeaturedImageOptions): Promise<string> {
  const stub = process.env["GRAPHICS_STUB_PATH"];
  if (stub) {
    await access(stub);
    console.log(kleur.dim(`  (using GRAPHICS_STUB_PATH=${stub})`));
    return stub;
  }

  const assets = await loadBrandAssets();
  const variant = opts.variant ?? "white";
  const html = blogFeaturedHtml(
    {
      title: opts.title,
      subtitle: opts.subtitle,
      eyebrow: opts.eyebrow,
      variant,
      slug: opts.slug,
    },
    assets,
    FEATURED_WIDTH,
    FEATURED_HEIGHT,
  );

  const outputPath = path.join(
    tmpdir(),
    `wp-blog-featured-${opts.slug}-${variant}-${Date.now()}.png`,
  );
  return renderToPng({
    html,
    width: FEATURED_WIDTH,
    height: FEATURED_HEIGHT,
    outputPath,
  });
}
