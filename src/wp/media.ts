import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Config } from "../config.js";
import { wpFetch } from "./client.js";

interface MediaResponse {
  id: number;
  source_url: string;
}

export interface FeaturedImageMeta {
  altText: string;
  caption: string;
}

export async function uploadFeaturedImage(
  imagePath: string,
  meta: FeaturedImageMeta,
  cfg: Config,
): Promise<number> {
  const buf = await readFile(imagePath);
  const filename = path.basename(imagePath);

  const res = await wpFetch<MediaResponse>(cfg, "/wp/v2/media", {
    method: "POST",
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
    body: buf,
  });

  // Set alt text + caption in a follow-up update so the upload itself stays simple.
  await wpFetch(cfg, `/wp/v2/media/${res.id}`, {
    method: "POST",
    body: JSON.stringify({
      alt_text: meta.altText,
      caption: meta.caption,
    }),
  });

  return res.id;
}
