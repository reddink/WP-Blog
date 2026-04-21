import { marked } from "marked";
import type { Config } from "../config.js";
import type { PostMetadata } from "../llm/metadata.js";
import type { ResolvedTaxonomy } from "./taxonomy.js";
import { wpFetch } from "./client.js";

export interface CreateDraftInput {
  body: string;
  meta: PostMetadata;
  mediaId: number;
  taxonomy: ResolvedTaxonomy;
}

export interface DraftResult {
  id: number;
  link: string;
  editUrl: string;
}

interface PostResponse {
  id: number;
  link: string;
}

export async function createDraftPost(
  input: CreateDraftInput,
  cfg: Config,
): Promise<DraftResult> {
  const html = await marked.parse(input.body, { async: true });

  const payload = {
    title: input.meta.title,
    status: "draft" as const,
    content: html,
    excerpt: input.meta.excerpt,
    featured_media: input.mediaId,
    categories: input.taxonomy.categoryIds,
    tags: input.taxonomy.tagIds,
    meta: {
      // Yoast SEO meta fields. These require Yoast to expose them via REST
      // (recent Yoast versions do; older installs may need a small mu-plugin).
      _yoast_wpseo_title: input.meta.meta_title,
      _yoast_wpseo_metadesc: input.meta.meta_description,
      _yoast_wpseo_focuskw: input.meta.focus_keyword,
    },
  };

  const res = await wpFetch<PostResponse>(cfg, "/wp/v2/posts", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  const editUrl = new URL(`/wp-admin/post.php?post=${res.id}&action=edit`, cfg.WP_BASE_URL).toString();
  return { id: res.id, link: res.link, editUrl };
}
