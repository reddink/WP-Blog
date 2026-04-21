import kleur from "kleur";
import type { Config } from "../config.js";
import type { PostMetadata } from "../llm/metadata.js";
import { wpFetch } from "./client.js";

interface Term {
  id: number;
  name: string;
  slug: string;
}

export interface ResolvedTaxonomy {
  categoryIds: number[];
  tagIds: number[];
}

export async function resolveTaxonomies(meta: PostMetadata, cfg: Config): Promise<ResolvedTaxonomy> {
  const [categories, tags] = await Promise.all([fetchAll(cfg, "categories"), fetchAll(cfg, "tags")]);

  const categoryIds: number[] = [];
  for (const wanted of meta.suggested_categories) {
    const match = findTerm(categories, wanted);
    if (match) {
      categoryIds.push(match.id);
    } else {
      console.warn(kleur.yellow(`  ! category "${wanted}" not found on WP — skipping (categories are never auto-created)`));
    }
  }

  const tagIds: number[] = [];
  for (const wanted of meta.suggested_tags) {
    const match = findTerm(tags, wanted);
    if (match) {
      tagIds.push(match.id);
    } else {
      const created = await wpFetch<Term>(cfg, "/wp/v2/tags", {
        method: "POST",
        body: JSON.stringify({ name: wanted }),
      });
      tagIds.push(created.id);
    }
  }

  return { categoryIds, tagIds };
}

let categoryNamesCache: Map<number, string> | undefined;

/**
 * Returns a cached id→name map of all WP categories, fetching once per run.
 * Used by featured-image scripts to derive the eyebrow text from a post's
 * primary category.
 */
export async function loadCategoryNames(cfg: Config): Promise<Map<number, string>> {
  if (categoryNamesCache) return categoryNamesCache;
  const cats = await fetchAll(cfg, "categories");
  categoryNamesCache = new Map(cats.map((c) => [c.id, c.name]));
  return categoryNamesCache;
}

async function fetchAll(cfg: Config, kind: "categories" | "tags"): Promise<Term[]> {
  const out: Term[] = [];
  let page = 1;
  for (;;) {
    const batch = await wpFetch<Term[]>(cfg, `/wp/v2/${kind}`, {
      query: { per_page: 100, page },
    });
    out.push(...batch);
    if (batch.length < 100) break;
    page += 1;
  }
  return out;
}

function findTerm(terms: Term[], wanted: string): Term | undefined {
  const norm = wanted.trim().toLowerCase();
  return terms.find((t) => t.name.toLowerCase() === norm || t.slug.toLowerCase() === norm);
}
