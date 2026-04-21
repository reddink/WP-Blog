# Excerpts audit — 2026-04-21

7 posts. All WP excerpts are **empty** — the ugly subtitles we saw are WP's auto-generated fallback from the post intro. Setting an excerpt in wp-admin replaces the auto-generated version on every surface (featured images, archives, RSS, social cards).

Drafts below follow the style guide: confident, plain English, active voice, no emoji, no hype, target ~120 chars so the featured image renders without truncation.

---

## ReddCoin Project Update – November 2025

- **ID:** `2179`
- **Slug:** `update-november-2025`
- **Status:** publish
- **Permalink:** https://www.reddcoin.com/update-november-2025/
- **Edit:** https://www.reddcoin.com/wp-admin/post.php?post=2179&action=edit
- **Post gist:** Long silence; heads-down on core testing. 483 unit + 216 functional tests passing. Critical SegWit bug caught during testing and fixed before release.

### Current excerpt (WP auto-generated)
> Hey everyone! I know this update is long overdue sorry for the silence…

### Suggested rewrite — 119 chars
```
Heads-down on stability: 483 unit tests, 216 functional tests, and a critical SegWit bug caught and fixed before release.
```

Alt (shorter, 100 chars):
```
A development update from the test bench — why the next release is worth the extra weeks of work.
```

---

## Project Update - October 2025

- **ID:** `846`
- **Slug:** `project-update-october-2025`
- **Status:** publish
- **Permalink:** https://www.reddcoin.com/project-update-october-2025/
- **Edit:** https://www.reddcoin.com/wp-admin/post.php?post=846&action=edit
- **Post gist:** Reddcoin Core 4.22.10 coming end of October enabling SegWit + CSV. BIP39 wallet security fix shipped. Block Book performance improvements. ReddID Phase 1 milestones. SLEX.io 6-day outage.

### Current excerpt (WP auto-generated)
> Massive update about everything Major Achievements Significant Challenges…

### Suggested rewrite — 108 chars
```
Core 4.22.10 activates SegWit and CSV, a BIP39 wallet fix ships, and ReddID Phase 1 progresses toward launch.
```

---

## Project Update - September 2025

- **ID:** `841`
- **Slug:** `project-update-september-2025`
- **Status:** publish
- **Permalink:** https://www.reddcoin.com/project-update-september-2025/
- **Edit:** https://www.reddcoin.com/wp-admin/post.php?post=841&action=edit
- **Post gist:** SLEX.io operational with RDD/USDT + RDD/USDC. SegWit + CSV prepared for Q4 2025 activation. ReddID source code released publicly. Exchange diversification continues.

### Current excerpt (WP auto-generated)
> Massive update about everything Major Progress Current Status…

### Suggested rewrite — 117 chars
```
SLEX.io is live with RDD/USDT and RDD/USDC pairs, SegWit and CSV are ready for Q4, and ReddID development accelerates.
```

---

## Project Update - August 2025

- **ID:** `833`
- **Slug:** `project-update-august-2025`
- **Status:** publish
- **Permalink:** https://www.reddcoin.com/project-update-august-2025/
- **Edit:** https://www.reddcoin.com/wp-admin/post.php?post=833&action=edit
- **Post gist:** 6M block competition concluded (winner: Obito, 6M RDD). SLEX.io launched July 30 with dual stablecoin pairs. ReddID source released on GitHub. Xeggex permanently closed.

### Current excerpt (WP auto-generated)
> Massive update about everything Major Achievements Exchange Ecosystem Changes…

### Suggested rewrite — 120 chars
```
SLEX.io launches with dual stablecoin pairs, the 6M block competition concludes, and ReddID source goes public on GitHub.
```

---

## Project Update - July 2025

- **ID:** `819`
- **Slug:** `project-update-july-2025`
- **Status:** publish
- **Permalink:** https://www.reddcoin.com/project-update-july-2025/
- **Edit:** https://www.reddcoin.com/wp-admin/post.php?post=819&action=edit
- **Post gist:** 6 Million Block Guessing Competition live on Telegram. Competition bot in beta. XeggeX exchange shutdown announced. 7M block milestone coming.

### Current excerpt (WP auto-generated)
> Major Announcements 6 Million Block Guessing Competition…

### Suggested rewrite — 115 chars
```
The 6 million block guessing competition is live with 6M RDD to the winner, and XeggeX announces it is shutting down.
```

---

## Xeggex Shutting Down

- **ID:** `854`
- **Slug:** `xeggex-shutting-down`
- **Status:** publish
- **Permalink:** https://www.reddcoin.com/xeggex-shutting-down/
- **Edit:** https://www.reddcoin.com/wp-admin/post.php?post=854&action=edit
- **Post gist:** Xeggex shutting down and filing for bankruptcy following February hack. Uncertainty for user funds and withdrawals. Reddcoin holders advised to consider alternatives.

### Current excerpt (WP auto-generated)
> Crypto Exchange XeggeX Shuts Down and Files for Bankruptcy A recent announcement…

### Suggested rewrite — 116 chars
```
XeggeX is shutting down and filing for bankruptcy after February's hack. Move any RDD off the exchange without delay.
```

---

## Reddcoin 4.22.9 Release

- **ID:** `2176`
- **Slug:** `reddcoin-4-22-9-release-2`
- **Status:** publish
- **Permalink:** https://www.reddcoin.com/reddcoin-4-22-9-release-2/
- **Edit:** https://www.reddcoin.com/wp-admin/post.php?post=2176&action=edit
- **Post gist:** Stable release. Blockchain sync reliability, network consistency, block validation, memory management, dependency updates, minor UI fixes, Italian + Russian translations.

### Current excerpt (WP auto-generated)
> We're thrilled to announce the official release of Reddcoin 4.22.9…

### Suggested rewrite — 124 chars
```
Reddcoin Core 4.22.9 improves sync reliability, tightens memory management, and refreshes dependencies for stakers and nodes.
```

---

## How to apply

1. Open each **Edit** URL above.
2. In the sidebar, find **Excerpt** (may be collapsed under "Post" → "Excerpt"). Paste the suggested rewrite.
3. **Update** (preserves the post's publish date — same behaviour as our featured-image script).
4. Once all 7 are done, run:
   ```
   npx tsx scripts/batch-refresh-featured-images.ts 2179 846 841 833 819 854 2176 --dry-run
   ```
   Review previews in `samples/batch-refresh/`, then re-run without `--dry-run`.
