# WP-Blog

A CLI toolkit for writing and refreshing the Reddcoin blog. It turns a Markdown brief into a WordPress draft post with generated body copy, SEO metadata, and an on-brand featured image — and it can also refresh featured images on already-published posts without touching anything else.

Built for **one blog** (https://www.reddcoin.com), deliberately. No multi-site, no web UI, no auto-publish.

---

## Table of contents

1. [What it does](#what-it-does)
2. [Prerequisites](#prerequisites)
3. [Install and first-time setup](#install-and-first-time-setup)
4. [Workflows](#workflows)
   - [A. Write and publish a new post](#a-write-and-publish-a-new-post-from-a-brief)
   - [B. Refresh the featured image on an existing post](#b-refresh-the-featured-image-on-an-existing-post)
   - [C. Batch-refresh featured images across many posts](#c-batch-refresh-featured-images-across-many-posts)
   - [D. Iterate on the graphics template without Claude calls](#d-iterate-on-the-graphics-template-without-claude-calls)
   - [E. Push a previously-approved draft from the local archive](#e-push-a-previously-approved-draft-from-the-local-archive)
   - [F. Audit and improve existing WordPress excerpts](#f-audit-and-improve-existing-wordpress-excerpts)
   - [G. Clean up orphaned media](#g-clean-up-orphaned-media)
5. [Brief format](#brief-format)
6. [Configuration (`.env`)](#configuration-env)
7. [Graphics — template, variants, palette](#graphics--template-variants-palette)
8. [Style guide and voice](#style-guide-and-voice)
9. [WordPress server setup](#wordpress-server-setup)
10. [Scripts reference](#scripts-reference)
11. [Troubleshooting](#troubleshooting)
12. [Project layout](#project-layout)
13. [Developer notes](#developer-notes)

---

## What it does

- **Writes** full blog posts from a structured brief using Claude (Opus for drafting, Haiku for metadata), enforcing the Reddcoin voice via a cached style guide.
- **Renders** a 1200×630 branded featured image (gradient, pinwheel watermark, Goldplay font, logo lockup) using the same visual language as https://brand.reddcoin.com. Supports two variants (`white`, `colour`) and a slug-derived accent colour that varies by post for visual variety.
- **Publishes** as a **draft** to WordPress via REST — never auto-publishes. You always click Publish in wp-admin.
- **Refreshes** featured images on existing posts without modifying title, body, status, categories, tags, dates, or Yoast meta. Old media is kept in the library, so every change is reversible.
- **Maintains** your media library: identifies and deletes only the orphaned uploads this tool itself created (filename-guarded, never touches anyone else's files).

---

## Prerequisites

- **Node.js ≥ 20** (LTS). Uses native `fetch`, ESM, top-level await.
- **Playwright + Chromium** for graphics rendering. `npm install` handles the package; the browser binary downloads on first install (`npx playwright install chromium`).
- **An Anthropic API key** with access to Claude Opus and Haiku (`claude-opus-4-7`, `claude-haiku-4-5-20251001` are the defaults).
- **A WordPress Application Password** for a user with `edit_posts`, `publish_posts`, `upload_files` capabilities. Generate one in wp-admin → Users → Profile → Application Passwords.
- **The Yoast meta mu-plugin** deployed on the WP server (see [WordPress server setup](#wordpress-server-setup) — it's a one-off ~1 KB drop into `/wp-content/mu-plugins/`).

---

## Install and first-time setup

```bash
git clone <this-repo> WP-Blog
cd WP-Blog
npm install
npx playwright install chromium
cp .env.example .env   # then fill in the values
```

Fill in `.env`:

```env
ANTHROPIC_API_KEY=sk-ant-...
WP_BASE_URL=https://www.reddcoin.com
WP_USER=your-wp-username
WP_APP_PASSWORD=xxxx xxxx xxxx xxxx xxxx xxxx   # spaces are fine, stripped automatically
```

Smoke-test the WordPress connection:

```bash
npx tsx scripts/wp-ping.ts
```

You should see a 200 response with the user profile including `edit_posts: yes`, `publish_posts: yes`, `upload_files: yes`.

Deploy the Yoast mu-plugin (once, per server):

```bash
scp -i /path/to/your-ssh-key.pem \
    wp-mu-plugins/wp-blog-yoast-rest.php \
    root@<your-wp-host>:/var/www/html/wp-content/mu-plugins/
ssh -i /path/to/your-ssh-key.pem root@<your-wp-host> \
    'chown www-data:www-data /var/www/html/wp-content/mu-plugins/wp-blog-yoast-rest.php'
```

Without this file, Yoast SEO meta writes will silently be dropped. See [WordPress server setup](#wordpress-server-setup) for why.

---

## Workflows

### A. Write and publish a new post from a brief

1. Create a Markdown brief at `briefs/<slug>.md` (see [Brief format](#brief-format)).
2. Dry-run locally — no WP upload:
   ```bash
   npm run draft -- briefs/my-post.md
   ```
   This generates the post body, metadata, and featured image, and archives everything to `posts/<slug>/`. Review the output, adjust the brief, re-run as needed.
3. When satisfied, push to WP as a draft:
   ```bash
   npm run dev -- generate briefs/my-post.md
   ```
   You'll see an interactive preview and a confirm prompt before anything hits WP. The post lands as `status: draft` — log into wp-admin to review and Publish manually.

**What gets set on the WP post:**

| Field | Source |
|---|---|
| `title` | Claude-generated from the brief's `working_title` |
| `content` | Claude draft, markdown → HTML at the WP boundary |
| `excerpt` | Claude-generated, ~100–260 chars |
| `featured_media` | Uploaded PNG, 1200×630 branded |
| `categories` | Resolved from `category_hints` (missing ones are skipped with a warning — never auto-created) |
| `tags` | Resolved from `tag_hints` (missing ones **are** auto-created) |
| `meta._yoast_wpseo_title` | Claude-generated, ≤70 chars |
| `meta._yoast_wpseo_metadesc` | Claude-generated, 40–160 chars |
| `meta._yoast_wpseo_focuskw` | Claude-generated focus keyword |
| `status` | Always `draft` |

### B. Refresh the featured image on an existing post

To swap **only** the featured image on a post — nothing else is modified:

```bash
# dry run: render locally, preview, don't upload
npx tsx scripts/refresh-featured-image.ts <postId> --dry-run

# push the new image, with a confirm prompt
npx tsx scripts/refresh-featured-image.ts <postId>

# push without the prompt (for scripted use)
npx tsx scripts/refresh-featured-image.ts <postId> --no-confirm
```

The script:

1. Fetches the post's current `title` and `excerpt` via REST.
2. Resolves the eyebrow (upper-left text on the image) in this order:
   - `--eyebrow="..."` CLI flag
   - Name of the post's first (primary) category
   - Default `"Reddcoin Blog"`
3. Renders a new 1200×630 PNG using the post's slug to pick the gradient accent.
4. Uploads the PNG to `/wp/v2/media`.
5. PATCHes the post with `{ featured_media: <newId> }` — **and nothing else**.

The old featured image is **not deleted** — it stays in the media library unlinked. You can always revert by PATCHing the old ID back.

Flags:

- `--variant=white|colour` — swap template variant (default `white`).
- `--eyebrow="Release Notes"` — override the auto-resolved eyebrow.
- `--dry-run` — render locally, skip upload + PATCH.
- `--no-confirm` — skip interactive confirm (the guards still apply).

### C. Batch-refresh featured images across many posts

```bash
# dry run — renders all locally, puts PNGs in samples/batch-refresh/
npx tsx scripts/batch-refresh-featured-images.ts 2179 846 841 833 819 854 --dry-run

# review previews, then re-run without --dry-run to actually push
npx tsx scripts/batch-refresh-featured-images.ts 2179 846 841 833 819 854
```

Two-phase execution:

1. **Phase 1** — fetch + render all posts locally. Stop here if `--dry-run`. Otherwise show the list and prompt for one confirmation.
2. **Phase 2** — upload + PATCH each post sequentially. Failures are reported but don't abort the batch (each post is independent).

The same eyebrow-resolution rules apply per post (CLI flag > primary category name > default). A single `--eyebrow="..."` flag applies to **all** posts in the batch.

### D. Iterate on the graphics template without Claude calls

Daily dev loop when tweaking the image design:

```bash
# render just the image for a specific post using its existing meta.json
npx tsx scripts/regen-image.ts <slug>
npx tsx scripts/regen-image.ts <slug> --variant=colour
npx tsx scripts/regen-image.ts <slug> --both   # both variants side-by-side

# render a palette preview — 8 sample slugs showing the accent colour rotation
npx tsx scripts/palette-preview.ts
# or with custom slugs
npx tsx scripts/palette-preview.ts foo bar baz
```

`regen-image.ts` reads `posts/<slug>/meta.json` (created by the main pipeline) and re-renders `posts/<slug>/featured.png`. ~500 ms per render — no LLM calls, no cost. Resolution order for variant and eyebrow: CLI flag > brief front-matter > default.

`palette-preview.ts` writes 8 PNGs to `samples/palette/`, one per slot in the pinwheel-derived accent palette. Useful for visualising the colour-by-slug behaviour.

### E. Push a previously-approved draft from the local archive

If you've already generated, reviewed, and archived a post locally and want to push **that exact version** without re-running Claude (deterministic, reproducible):

```bash
npx tsx scripts/publish-from-archive.ts <slug>
```

Reads `posts/<slug>/post.md`, `meta.json`, and `featured.png` directly — no LLM calls, no re-rendering. Useful when your first dry-run produced exactly what you wanted and you just want to commit it.

### F. Audit and improve existing WordPress excerpts

WordPress auto-generates excerpts from a post's intro when no excerpt is set — which often looks awful (emojis, truncated mid-sentence, section headers concatenated). To audit a set of posts and write better excerpts:

```bash
npx tsx scripts/dump-excerpts.ts <id1> <id2> ... [--out=samples/excerpts-audit.md]
```

Produces a markdown file with, for each post:
- The raw excerpt as stored in WP
- The cleaned version (what would render on an image)
- An empty "Suggested rewrite" section for you to fill in
- The edit URL (one click to wp-admin)

Write the replacements in wp-admin's Excerpt sidebar. Once updated, re-run `batch-refresh-featured-images.ts` to regenerate images with the cleaner subtitles.

### G. Clean up orphaned media

This tool's uploads all have filenames starting with `wp-blog-featured-` so they're uniquely identifiable.

```bash
# list: show in-use vs orphaned (read-only, never deletes)
npx tsx scripts/list-orphaned-media.ts

# delete: explicit IDs only, filename-guarded
npx tsx scripts/delete-media.ts <id> [<id> ...] --dry-run
npx tsx scripts/delete-media.ts <id> [<id> ...]
```

Safety guards on `delete-media.ts`:

1. IDs must be passed explicitly on the command line. There is no "delete all orphaned" sweep.
2. Every ID is verified to have a `wp-blog-featured-*` filename — one mismatch and the **whole batch aborts** before any delete.
3. Every ID is verified to not currently be the featured_media of any post (re-checked at run time).
4. Interactive confirm on the total count (skip with `--no-confirm`; the guards still apply).
5. Uses `force=true` — deletes are permanent (bypasses the WP trash).

---

## Brief format

`briefs/<slug>.md` is YAML front-matter + freeform notes. The schema is enforced by zod at load time (`src/brief.ts`).

```markdown
---
# required
slug: pos-v2-mainnet                  # kebab-case
working_title: PoSV2 hits mainnet     # Claude may improve it

# optional — everything below this line is optional
audience: reddcoin community
angle: technical milestone, what changes for stakers
links:
  - https://github.com/reddcoin-project/reddcoin/releases/tag/v...
must_mention:
  - minimum stake age unchanged
  - upgrade timeline
category_hints:
  - Development Update
tag_hints:
  - posv
  - staking
  - release

# Graphics controls
image_variant: white           # "white" (default, subtle) or "colour" (bold)
eyebrow: "Release Notes"       # Max 40 chars. Overrides the default "Reddcoin Blog"
                               # and, when refreshing an existing post, its primary
                               # category name.
---

Freeform notes, bullets, quotes, structure suggestions. Claude uses this as the
source material for the draft — include anything you'd give a junior writer.
```

See `briefs/security-is-the-best-practice.md` for a full worked example.

### Style / quality guidelines for briefs

- **Be concrete.** Dates, version strings, URLs, names. The model won't invent them.
- **`must_mention`** is a guarantee — every item is included exactly once in a natural place.
- **Notes under the front-matter** can be prose, bullets, or a proposed structure. The model treats it as raw material.
- **Don't include style rules** in the brief — those live in `prompts/style-guide.md` and apply site-wide.

---

## Configuration (`.env`)

Required:

| Var | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Anthropic SDK key |
| `WP_BASE_URL` | e.g. `https://www.reddcoin.com` — no trailing slash |
| `WP_USER` | WordPress username (NOT the email) |
| `WP_APP_PASSWORD` | Application password. Spaces OK — they're stripped automatically. |

Optional overrides:

| Var | Default | Purpose |
|---|---|---|
| `CLAUDE_DRAFT_MODEL` | `claude-opus-4-7` | Long-form draft model |
| `CLAUDE_META_MODEL` | `claude-haiku-4-5-20251001` | Title / excerpt / tags model |
| `GRAPHICS_STUB_PATH` | unset | If set, skip Chromium and return this file path as the featured image (dev fallback) |

`.env` is gitignored; `.env.example` is committed as the template. Validation uses zod (`src/config.ts`); startup fails fast on any missing or bad value.

---

## Graphics — template, variants, palette

### Output format

Every featured image is a **1200×630 PNG**, Open Graph standard size. Yoast, Twitter cards, and WP's featured image slot all accept this natively.

### Design

- Gradient background: dark grey top-left → slug-coloured accent bottom-right
- Pinwheel watermark behind content (variant-dependent)
- Eyebrow (category / custom) in coloured small caps
- Headline in Goldplay Bold, auto-sized by length (72/60/50/42 px)
- Supporting subtitle in Goldplay Regular, word-boundary truncated at 140 chars
- Logo lockup bottom-left
- "The Social Currency" tagline bottom-right

### Variants

| Variant | Pinwheel | Gradient accent | Use for |
|---|---|---|---|
| `white` (default) | White, 12% opacity, 1px blur | Slug-derived (8-colour palette) | Most posts — subtle, readable |
| `colour` | Full-colour, 35% opacity, no blur | Reddcoin red | High-impact posts (releases, announcements) |

### Slug-driven palette

The `white` variant picks its bottom-right accent colour from this palette based on a deterministic hash of the post's slug:

| Hex | Source (pinwheel) |
|---|---|
| `#008fc5` | teal blue |
| `#00aeef` | bright cyan |
| `#54b948` | kelly green |
| `#8dc63f` | yellow-green |
| `#e31b23` | Reddcoin red |
| `#f04d3c` | coral |
| `#fdbb30` | gold |
| `#ffd200` | yellow |

Same slug → same colour forever. Different posts → different colours, visually distinct in archive/grid views. The accent colour is also used as the **eyebrow text colour** so the two elements coordinate.

### Tuning

- **Font sizes / spacing / colours**: `src/graphics/templates.ts`
- **Add a new template**: create a new function alongside `blogFeaturedHtml`, expose it from `src/graphics/index.ts` with its own entry point.
- **Brand assets**: `images/ReddCoin-Pinwheel-*.svg` and `images/ReddCoin-Logo-White.svg`. Replace to re-skin.
- **Font files**: `fonts/Goldplay-{Regular,Medium,SemiBold}.woff2`. `@font-face` declarations in `src/graphics/render.ts`.

---

## Style guide and voice

`prompts/style-guide.md` is loaded on every Claude call and marked with `cache_control: ephemeral` so subsequent requests hit the prompt cache. It's the single biggest quality lever in the system.

The style guide defines:
- Voice and tone (confident, technically literate, community-first)
- Brand terms (Reddcoin one word, PoSV, ReddID)
- Required structural elements (lede, ≥2 H2 sections, forward-looking close)
- Banned words and phrases (no "revolutionary", no emojis in body, no price talk)
- Few-shot examples (add 1–3 past reddcoin.com posts as the voice anchor)

When a generated post's voice isn't right, edit the style guide first — not the brief, not the code.

---

## WordPress server setup

This tool was written for a specific WP install: Apache + mod_php 8.3 behind Cloudflare. A few non-obvious things had to be in place; documenting here so a fresh server can be made compatible.

### 1. Application Password auth must work

- In wp-admin → Users → Profile → Application Passwords, generate one for your integration.
- **Wordfence must not be blocking app passwords.** Check **Wordfence → Login Security → Settings → "Disable WordPress Application Passwords"** — this must be **off**. If on, every REST auth attempt fails with a 401 that looks like an anonymous request.
- `.htaccess` must forward the `Authorization` header to PHP. Default WordPress `.htaccess` does this via `RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]`. If you've customised `.htaccess`, make sure that line (or equivalent) is present and executes before any `[L]` rule.
- If Cloudflare is in front, make sure no Worker, Transform Rule, or WAF rule is stripping or rewriting `Authorization` on `/wp-json/*`. Test with `scripts/wp-diagnose.ts` which compares Cloudflare vs direct-origin responses.

### 2. The Yoast REST meta mu-plugin

**Without this, Yoast SEO fields silently fail to save.**

Yoast's own REST API is read-only (see [developer.yoast.com](https://developer.yoast.com/customization/apis/rest-api/)). Writing meta title / description / focus keyword via the standard `POST /wp/v2/posts` `meta` field only works if the keys are registered with `show_in_rest: true`. Yoast doesn't do that itself.

The one-shot fix is `wp-mu-plugins/wp-blog-yoast-rest.php`. It registers six Yoast meta keys for REST read+write, gated by `current_user_can('edit_posts')`. Deploy it once:

```bash
scp wp-mu-plugins/wp-blog-yoast-rest.php <host>:/var/www/html/wp-content/mu-plugins/
ssh <host> 'chown www-data:www-data /var/www/html/wp-content/mu-plugins/wp-blog-yoast-rest.php'
```

Verify with `curl -u "$USER:$PW" https://<site>/wp-json/wp/v2/posts/<id>?context=edit` — the `meta` object should contain `_yoast_wpseo_*` keys, empty or populated.

### 3. Node user capabilities

The WP user whose application password you use needs:

- `edit_posts` — create drafts
- `publish_posts` — (optional, but wp-ping checks it)
- `upload_files` — upload featured images

An Administrator role trivially has these. Editor works too.

---

## Scripts reference

| Script | What it does | Skips Claude | Writes to WP |
|---|---|---|---|
| `npm run draft -- briefs/<slug>.md` | Full pipeline, **`--dry-run`** → archive only | no | no |
| `npm run dev -- generate briefs/<slug>.md` | Full pipeline, push as draft | no | yes |
| `scripts/regen-image.ts <slug>` | Re-render featured PNG from archive meta.json | yes | no |
| `scripts/publish-from-archive.ts <slug>` | Push the archived post to WP as a draft | yes | yes |
| `scripts/refresh-featured-image.ts <postId>` | Swap only `featured_media` on an existing post | yes | yes |
| `scripts/batch-refresh-featured-images.ts <ids>` | Same as above, many posts in one go | yes | yes |
| `scripts/palette-preview.ts [slugs]` | Render 8 samples of the accent palette | yes | no |
| `scripts/dump-excerpts.ts <ids>` | Audit + suggest-rewrite excerpts for a set of posts | yes | no |
| `scripts/list-orphaned-media.ts` | List our uploads in WP media library: in-use vs orphaned | yes | no |
| `scripts/delete-media.ts <ids>` | Delete explicit media IDs (filename-guarded, in-use-guarded) | yes | yes |
| `scripts/wp-ping.ts` | Auth smoke test | yes | no |
| `scripts/wp-diagnose.ts` | Layered REST auth diagnostics (when `wp-ping` fails) | yes | no |
| `scripts/build-post-templates.js` | Standalone brand-pack batch renderer (separate concern) | yes | no |

### Dev scripts (npm)

| Command | Purpose |
|---|---|
| `npm run build` | `tsc` to `dist/` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` / `npm run test:watch` | Vitest |
| `npm run lint` / `npm run lint:fix` | ESLint |
| `npm run format` / `npm run format:check` | Prettier |

---

## Troubleshooting

### `401 rest_not_logged_in` on `wp-ping`

You're sending auth, WP's ignoring it. In order of likelihood:

1. **Wordfence is blocking app passwords.** Run:
   ```bash
   ssh <host> 'cd /var/www/html && sudo -u www-data wp eval \
       "echo wfConfig::get(\"loginSec_disableApplicationPasswords\");"'
   ```
   If it prints `1`, turn it off in Wordfence UI and **click Save in that specific section** (Wordfence saves per-section).

2. **`.htaccess` stopped forwarding `Authorization`.** Run `scripts/wp-diagnose.ts`. If the bogus-password probe returns the same error as anon, the header isn't reaching PHP.

3. **Cloudflare is rewriting the header.** If `wp-diagnose.ts` via Cloudflare fails but a direct-origin test (`curl --resolve www.yoursite.com:443:<origin-ip> -k`) succeeds, the problem's upstream.

4. **Password actually wrong / was deleted.** Regenerate in wp-admin → Users → Profile → Application Passwords.

### Yoast fields are empty on the post after a push

The mu-plugin at `/wp-content/mu-plugins/wp-blog-yoast-rest.php` isn't loaded. Confirm:

```bash
ssh <host> 'ls -la /var/www/html/wp-content/mu-plugins/'
```

Redeploy if missing. You can also verify registration:

```bash
sudo -u www-data wp eval \
  '$r = rest_get_server()->dispatch(new WP_REST_Request("OPTIONS", "/wp/v2/posts"));
   var_dump(isset($r->data["schema"]["properties"]["meta"]["properties"]["_yoast_wpseo_title"]));'
```

Should print `bool(true)` once the plugin is active.

### `Graphics module not yet wired` on pipeline run

`src/graphics/index.ts` is a functional module, but during first-time setup `GRAPHICS_STUB_PATH` may be set in `.env` pointing at a missing file. Either comment out that line (so the real Playwright renderer runs) or point it at a real PNG.

### Categories aren't being set

Categories are **never auto-created** — this is deliberate. If `category_hints` contains a category that doesn't exist on the site, the pipeline warns and skips it. Create the category in wp-admin first, then re-run.

Tags **are** auto-created.

### Featured image looks truncated

Subtitle hard-truncates at 140 chars at a word boundary. If your excerpt is longer, shorten it in wp-admin (Excerpt sidebar) — then re-run `batch-refresh-featured-images.ts`.

---

## Project layout

```
src/
  cli.ts                    # commander entrypoint
  pipeline.ts               # end-to-end orchestration
  config.ts                 # zod-validated env loader
  brief.ts                  # parse + validate briefs
  util.ts                   # stripTags (HTML entities, emojis)
  llm/
    client.ts               # Anthropic client + prompt-cache helpers
    draft.ts                # post-body generation (Opus)
    metadata.ts             # title / excerpt / tags / Yoast (Haiku)
  wp/
    client.ts               # fetch wrapper, app-password auth
    media.ts                # upload featured image
    posts.ts                # md→html, create draft with meta
    taxonomy.ts             # categories / tags (+ loadCategoryNames)
  graphics/
    index.ts                # generateFeaturedImage() — public entry
    render.ts               # Playwright launch + asset loader
    templates.ts            # blog-featured template, palette, variants
  archive.ts                # posts/<slug>/{post.md, featured.png, meta.json}
  preview.ts                # terminal preview + confirm
  brief.test.ts, util.test.ts

prompts/
  style-guide.md            # voice, banned words, few-shot examples (cached)
  draft-system.md           # system prompt for drafting

images/                     # brand SVGs (pinwheels, logo)
fonts/                      # Goldplay woff2

wp-mu-plugins/
  wp-blog-yoast-rest.php    # source-of-truth for the Yoast REST mu-plugin

posts/<slug>/               # committed archive of each generated post
briefs/<slug>.md            # committed briefs

samples/
  palette/                  # committed palette reference renders
  batch-refresh/            # (gitignored) scratch dir for batch previews
  excerpts-audit.md         # scratch output from dump-excerpts.ts

scripts/                    # all the tools in "Scripts reference"

.env / .env.example         # .env gitignored
CLAUDE.md                   # instructions for Claude when working on this codebase
README.md                   # this file
```

---

## Developer notes

### Testing

- `npm test` — vitest, runs everything in `src/**/*.test.ts`.
- Current coverage: brief parser (schema validation, edge cases) and the `stripTags` utility (emoji / entity / HTML cases). Add tests when behaviour is non-obvious or when a regression would be silent in production.
- **Do not mock HTTP calls in integration tests.** If a WP interaction needs testing, prefer running against a fixture post on the real site or skipping.

### Lint and format

- `npm run lint` — ESLint 9 (flat config at `eslint.config.js`)
- `npm run format` — Prettier (`.prettierrc.json`)
- `scripts/build-post-templates.js` is ESLint-ignored — it's a CJS brand-pack tool with a separate lifecycle.

### Extending

- **Add a new brief field**: update the zod schema in `src/brief.ts`, the `Brief` interface, the `loadBrief` return, and add a test. Pipe it through to consumers.
- **Add a new graphics template** (e.g. square 1080×1080 for Instagram): add a function in `src/graphics/templates.ts`, expose via a new entry in `src/graphics/index.ts`, give it its own output size constants.
- **Add a new palette colour**: edit `PINWHEEL_PALETTE` in `src/graphics/templates.ts`. Re-run `scripts/palette-preview.ts` to see the new slot.
- **Change the style**: prefer editing `prompts/style-guide.md` over code. The guide is the source of truth for voice.

### Commit hygiene

- No emojis in commit messages.
- One focused change per commit — generated `posts/<slug>/` outputs are fine to commit alongside the brief they came from.
- Don't commit `.env`, `.local/`, or `samples/batch-refresh/`.

### Design principles (and what's out of scope)

- **One blog, one goal.** Multi-site, auto-publish, web UI, RSS monitoring, scheduling — all out of scope. The whole value is "brief in → draft on reddcoin.com", fast.
- **Idempotent up to the WP upload.** Re-running on the same brief overwrites the local archive; WP upload is the only side-effecting step.
- **The archive in `posts/<slug>/` is the source of truth.** WP is the publishing surface, not the database.
- **Categories are never auto-created; media is never auto-deleted.** These are the two places where "a little too helpful" could cause real problems.
- **Every side-effect is reversible.** Refresh-featured-image leaves the old media in the library. Delete-media is explicit-ID-only. Nothing ever auto-publishes.

---

## See also

- [CLAUDE.md](./CLAUDE.md) — companion doc for Claude when working in this codebase
- [developer.yoast.com/customization/apis/rest-api](https://developer.yoast.com/customization/apis/rest-api/) — Yoast REST docs
- [brand.reddcoin.com](https://brand.reddcoin.com/) — the brand kit the graphics pull from
