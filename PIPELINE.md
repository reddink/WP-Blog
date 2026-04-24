# How WP-Blog publishes a post

This is what happens, step by step, when you run:

```bash
npm run dev -- generate briefs/my-post.md
```

You write the brief. The tool handles everything else — drafting, branding, and uploading — up to the point of creating a **draft** on https://www.reddcoin.com. A human always clicks Publish.

---

## The eight steps

```
1. load config        → read .env, fail fast if anything is missing
2. load brief         → parse briefs/<slug>.md (front-matter + body)
3. draft the post     → Claude Opus writes the Markdown body
4. generate metadata  → Claude Haiku writes title, excerpt, tags, SEO fields
5. render image       → Playwright + Chromium paint a 1200×630 PNG
6. archive locally    → posts/<slug>/{post.md, featured.png, meta.json}
7. preview + confirm  → you review in the terminal and press y/n
8. push to WordPress  → upload image, create draft, print edit URL
```

Steps 1–6 are local and reversible — re-running on the same brief overwrites the archive. Step 8 is the only side-effecting step, and it only happens after you confirm.

If you pass `--dry-run` (or use `npm run draft`), the pipeline stops after step 6.

---

## Step 1 — Load config

Reads `.env` and validates it with zod. Required:

| Variable | What it is |
| --- | --- |
| `ANTHROPIC_API_KEY` | Your Anthropic API key, for drafting. |
| `WP_BASE_URL` | `https://www.reddcoin.com` |
| `WP_USER` | Your WP username (e.g. `cryptognasher`). |
| `WP_APP_PASSWORD` | Generated in wp-admin → Users → Profile → Application Passwords. |

Missing or malformed values abort the run immediately — nothing is called with bad credentials.

---

## Step 2 — Load the brief

Your brief lives at `briefs/<slug>.md` and looks like:

```markdown
---
slug: pos-v2-mainnet
working_title: PoSV2 hits mainnet
audience: reddcoin community
angle: technical milestone, what changes for stakers
links:
  - https://github.com/reddcoin-project/reddcoin/releases/...
must_mention:
  - minimum stake age unchanged
  - upgrade timeline
image_variant: white        # or "colour" for high-impact posts
---

Notes, bullets, quotes. Freeform — Claude will weave these into the post.
```

The brief is the entire spec. Everything downstream is derived from it.

---

## Step 3 — Draft the body (Claude Opus)

`claude-opus-4-7` generates the post body in Markdown.

- The **Reddcoin style guide** (`prompts/style-guide.md`) is sent with every request and **cached** server-side, so you pay for it once per 5-minute window rather than every run.
- The brief (front-matter + notes) is appended as the per-run input.
- Output is Markdown — HTML conversion happens later, at the WordPress boundary.

You won't be asked to tweak the voice at runtime. Edit `prompts/style-guide.md` if the tone drifts.

---

## Step 4 — Generate metadata (Claude Haiku)

`claude-haiku-4-5-20251001` is a smaller, faster model. It produces strict-typed JSON with:

- `title` — the final post title (usually tightens your `working_title`)
- `excerpt` — short summary for the WP excerpt and Open Graph previews
- `tags` — suggested tags (existing tags matched by name; new ones auto-created later)
- `meta_title`, `meta_description`, `focus_keyword` — Yoast SEO fields

Haiku is used here because these are short, bounded outputs — no need to burn Opus on a 50-character title.

---

## Step 5 — Render the featured image (Playwright)

This is how the branded 1200×630 PNG gets made. No AI image generation — it's a deterministic render of a branded HTML template.

**What goes in:**
- The title and excerpt from step 4
- Your slug (drives the accent colour, deterministically)
- `image_variant` from the brief: `white` (default, subtle watermark) or `colour` (bold)
- Optional `eyebrow` line from the brief (defaults to "Reddcoin Blog")

**Brand assets, loaded once and cached in memory:**
- Pinwheel SVGs (white + colour) from `images/`
- White Reddcoin logo lockup SVG from `images/`
- Goldplay woff2 fonts from `fonts/`, wired up with `@font-face`

**The HTML template:**
- **Background:** dark gradient (`#0D0D0D → #1A1A1A → accent`). The accent is picked from an 8-colour pinwheel-derived palette by hashing the slug, so every post gets a visibly different warm corner. The `colour` variant always uses Reddcoin red.
- **Pinwheel watermark:** inlined SVG, offset off the top-right corner, rotated −12°. White variant is subtle (12% opacity + 1px blur); colour variant is bold (35% opacity, no blur).
- **Text block:** eyebrow line (accent-coloured, uppercase, letter-spaced), the headline `<h1>` (font size auto-steps 72 → 60 → 50 → 42 px depending on title length), and the excerpt underneath (truncated to ~140 chars at a word boundary).
- **Corners:** white logo lockup bottom-left, "The Social Currency" tagline bottom-right.

**The render:**

1. `chromium.launch()` — headless Chromium boots (~1 second).
2. A new page opens at exactly `1200 × 630` viewport.
3. The template HTML (with SVGs and fonts inlined via `file://` and `@font-face`) is set with `page.setContent`.
4. A 250 ms settle wait lets the Goldplay webfont render.
5. `page.screenshot()` clips to the viewport and writes the PNG to a temp file.
6. The browser closes. One launch per post — the pipeline only runs once per brief, so pooling isn't worth the complexity.

During graphics-only iteration you can skip Claude entirely with `npx tsx scripts/regen-image.ts <slug>`, which re-reads `posts/<slug>/meta.json` and re-renders in ~500 ms. Set `GRAPHICS_STUB_PATH` in `.env` to skip Chromium entirely during unrelated dev work.

---

## Step 6 — Archive locally

The draft is written to `posts/<slug>/`:

```
posts/<slug>/
  post.md        # the Markdown body Claude produced
  featured.png   # the image Playwright rendered
  meta.json      # title, excerpt, tags, Yoast fields, image variant, etc.
```

This directory is committed to git and is the **source of truth**. WordPress is a publishing surface — if you ever need to re-publish, `scripts/publish-from-archive.ts` can push this folder straight to WP without calling Claude again.

If you passed `--dry-run`, the pipeline prints the archive path and stops here.

---

## Step 7 — Preview and confirm

The terminal prints:
- The rendered Markdown body
- The image path (open it in your file manager to eyeball it)
- The metadata that will be posted

Then a prompt: **`Publish draft to WP? (y/n)`**

- `n` — the local archive is kept at `posts/<slug>/`; nothing is sent to WP. Edit the brief and re-run, or use the helper scripts to tweak just the image or just the metadata.
- `y` — continue to step 8.

This is your last local-only checkpoint. After this, WordPress learns about the post.

---

## Step 8 — Push to WordPress

Everything here goes through the WP REST API with HTTP Basic Auth (app password):

1. **Resolve taxonomies.**
   - Categories are fetched from `/wp/v2/categories` and matched by name. **Missing categories are a warning, not an auto-create** — create them yourself in wp-admin first.
   - Tags are fetched from `/wp/v2/tags`; missing ones are created via `POST /wp/v2/tags`.

2. **Upload the featured image** to `/wp/v2/media` as a PNG attachment, then a follow-up `POST /wp/v2/media/<id>` sets the `alt_text` (= title) and `caption` (= excerpt). The media ID comes back.

3. **Create the draft post** via `POST /wp/v2/posts`:
   - Markdown body → HTML (via `marked`) in the `content` field
   - `status: "draft"` — **always draft, never auto-published**
   - `featured_media`: the media ID from step 2
   - `categories`, `tags`, `excerpt`
   - `meta._yoast_wpseo_{title,metadesc,focuskw}` — Yoast SEO fields

4. **Print the edit URL.** The tool prints something like:

   ```
   ✓ draft created: https://www.reddcoin.com/wp-admin/post.php?post=12345&action=edit
   ```

Open that URL, review in wp-admin, and click **Publish** when you're ready.

---

## Common things to know

**The tool never auto-publishes.** Every post lands in wp-admin as a draft, always. If you want it live, you click Publish yourself. This is a hard guarantee of the pipeline, not a configurable flag.

**The local archive is the source of truth.** If something goes wrong with WordPress, or you want to tweak after the fact, the Markdown and PNG in `posts/<slug>/` are authoritative. The helper scripts can replay from it without any Claude calls.

**Yoast SEO requires a server-side mu-plugin.** Yoast's own REST API is read-only. A small plugin at `wp-mu-plugins/wp-blog-yoast-rest.php` must be deployed on the WP server to register the `_yoast_wpseo_*` keys for writes. If your posts save but the SEO fields are empty, the plugin isn't loaded.

**If WP auth fails with 401**, the most common cause isn't your app password — it's Wordfence silently disabling Application Passwords. See the WordPress notes in `CLAUDE.md` for the one-command check. `npx tsx scripts/wp-ping.ts` is a fast smoke test; `wp-diagnose.ts` digs deeper.

**Re-rendering just the image** is the cheapest iteration — use `scripts/regen-image.ts <slug>` instead of re-running the full pipeline. It re-uses `meta.json` and takes ~500 ms (vs ~15 s for a full Claude run).

**Swapping the image on an already-published post** is `scripts/refresh-featured-image.ts <postId>`. It only touches `featured_media`; nothing else on the post is modified.

---

## At a glance

| What | Where | Notes |
| --- | --- | --- |
| Your brief | `briefs/<slug>.md` | The one thing you write. |
| Generated draft | `posts/<slug>/` | Markdown + PNG + metadata, committed. |
| Style voice | `prompts/style-guide.md` | Edit here to change the tone. |
| Credentials | `.env` | Gitignored. `.env.example` shows the fields. |
| WordPress output | `https://www.reddcoin.com/wp-admin` | Always a draft. You publish. |
