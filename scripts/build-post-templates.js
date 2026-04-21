const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const postsDir = path.join(root, 'assets', 'social', 'posts');
if (!fs.existsSync(postsDir)) fs.mkdirSync(postsDir, { recursive: true });

const pinwheelCLR   = fs.readFileSync(path.join(root, 'images', 'ReddCoin-Pinwheel-CLR-256.svg'),   'utf8');
const pinwheelWhite = fs.readFileSync(path.join(root, 'images', 'ReddCoin-Pinwheel-White-256.svg'), 'utf8');
// Use the no-tag logo in the corner — the tagline is displayed separately in the
// bottom-right so we don't want it duplicated beneath the wordmark.
const logoWhite     = fs.readFileSync(path.join(root, 'images', 'ReddCoin-Logo-White.svg'),         'utf8');

const fontFace = `
@font-face {
  font-family: 'Goldplay';
  src: url('file://${root}/fonts/Goldplay-Regular.woff2') format('woff2');
  font-weight: 400; font-style: normal;
}
@font-face {
  font-family: 'Goldplay';
  src: url('file://${root}/fonts/Goldplay-Medium.woff2') format('woff2');
  font-weight: 500; font-style: normal;
}
@font-face {
  font-family: 'Goldplay';
  src: url('file://${root}/fonts/Goldplay-SemiBold.woff2') format('woff2');
  font-weight: 700; font-style: normal;
}
`;

const CANONICAL_GRADIENT = 'linear-gradient(135deg, #0D0D0D 0%, #1A1A1A 60%, #E30613 140%)';

// Shared frame: background, watermark pinwheel, accent pinwheel, logo lockup
// variant: 'white' (default) uses the white pinwheel at 12% opacity with blur,
//          'colour' uses the colour pinwheel at 35% opacity with no blur.
function sharedFrame(w, h, innerHtml, variant = 'white') {
  const pwSize = Math.round(Math.max(w, h) * 1.4);
  const pwSvg = variant === 'colour' ? pinwheelCLR : pinwheelWhite;
  const pwOpacity = variant === 'colour' ? 0.35 : 0.12;
  const pwFilter = variant === 'colour' ? 'none' : 'blur(1px)';
  return `<!DOCTYPE html><html><head><style>
    ${fontFace}
    html, body {
      margin: 0; padding: 0;
      width: ${w}px; height: ${h}px;
      overflow: hidden;
      font-family: 'Goldplay', sans-serif;
    }
    .bg { position: absolute; inset: 0; background: ${CANONICAL_GRADIENT}; }
    .pw-deco {
      position: absolute;
      width: ${pwSize}px; height: ${pwSize}px;
      right: ${-Math.round(pwSize * 0.25)}px;
      top: ${-Math.round(pwSize * 0.15)}px;
      opacity: ${pwOpacity};
      transform: rotate(-12deg);
      filter: ${pwFilter};
    }
    .pw-deco svg { width: 100%; height: 100%; display: block; }
    .content {
      position: absolute; inset: 0;
      padding: 80px;
      display: flex; flex-direction: column;
      box-sizing: border-box;
      color: #FFFFFF;
    }
    .logo-corner {
      position: absolute;
      left: 80px; bottom: 80px;
      height: 80px;
    }
    .logo-corner svg { height: 100%; width: auto; display: block; }
    .tagline-corner {
      position: absolute;
      right: 80px; bottom: 80px;
      font-family: 'Goldplay', sans-serif;
      font-weight: 500;
      font-size: 22px;
      color: rgba(255,255,255,0.7);
    }
    .eyebrow {
      font-family: 'Rubik', 'Goldplay', sans-serif;
      font-size: 22px;
      font-weight: 600;
      color: #F9596A;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      margin-bottom: 24px;
    }
    .headline {
      font-family: 'Goldplay', sans-serif;
      font-weight: 700;
      font-size: 88px;
      line-height: 1.05;
      letter-spacing: -0.02em;
      color: #FFFFFF;
      margin: 0;
    }
    .supporting {
      font-family: 'Goldplay', sans-serif;
      font-weight: 400;
      font-size: 32px;
      line-height: 1.4;
      color: rgba(255,255,255,0.82);
      margin-top: 32px;
    }
    .flex-grow { flex: 1; }
    .big-number {
      font-family: 'Goldplay', sans-serif;
      font-weight: 700;
      font-size: 220px;
      line-height: 1;
      letter-spacing: -0.03em;
      color: #FFFFFF;
    }
    .big-number .unit { color: #F9596A; }
    .number-label {
      font-family: 'Goldplay', sans-serif;
      font-weight: 500;
      font-size: 36px;
      color: rgba(255,255,255,0.82);
      margin-top: 16px;
    }
    .quote {
      font-family: 'Goldplay', sans-serif;
      font-weight: 500;
      font-size: 54px;
      line-height: 1.25;
      color: #FFFFFF;
    }
    .quote .open-mark {
      display: block;
      font-family: 'Goldplay', sans-serif;
      font-weight: 700;
      font-size: 160px;
      line-height: 0.8;
      color: #F9596A;
      margin-bottom: 12px;
    }
    .attribution {
      margin-top: 36px;
      font-family: 'Goldplay', sans-serif;
      font-weight: 500;
      font-size: 24px;
      color: rgba(255,255,255,0.7);
    }
    .avatar {
      width: 128px; height: 128px;
      border-radius: 50%;
      background: #E30613;
      display: flex; align-items: center; justify-content: center;
      overflow: hidden;
      border: 4px solid rgba(255,255,255,0.15);
    }
    .avatar svg { width: 70%; height: 70%; }
  </style></head><body>
    <div class="bg"></div>
    <div class="pw-deco">${pwSvg}</div>
    ${innerHtml}
    <div class="logo-corner">${logoWhite}</div>
  </body></html>`;
}

// ---- TEMPLATES ----

function announcementTemplate(w, h, variant) {
  const inner = `
    <div class="content">
      <div class="flex-grow" style="display:flex; flex-direction:column; justify-content:center;">
        <div class="eyebrow">Announcement</div>
        <h1 class="headline">ReddCoin<br/>Protocol v3<br/>is live.</h1>
        <p class="supporting">Faster stakes, lower fees, and a smoother experience for the whole community.</p>
      </div>
    </div>
    <div class="tagline-corner">The Social Currency</div>
  `;
  return sharedFrame(w, h, inner, variant);
}

function quoteTemplate(w, h, variant) {
  const inner = `
    <div class="content">
      <div class="flex-grow" style="display:flex; flex-direction:column; justify-content:center;">
        <div class="quote">
          <span class="open-mark">"</span>
          Tipping a creator with ReddCoin feels like handing a friend a coffee — instant, personal, and warm.
        </div>
        <div class="attribution">— Ana M., community member</div>
      </div>
    </div>
    <div class="tagline-corner">The Social Currency</div>
  `;
  return sharedFrame(w, h, inner, variant);
}

function statsTemplate(w, h, variant) {
  const inner = `
    <div class="content">
      <div class="flex-grow" style="display:flex; flex-direction:column; justify-content:center; align-items:flex-start;">
        <div class="eyebrow">Network milestone</div>
        <div class="big-number"><span class="unit">Ɍ</span>1.2M</div>
        <div class="number-label">tipped across the community this quarter</div>
      </div>
    </div>
    <div class="tagline-corner">The Social Currency</div>
  `;
  return sharedFrame(w, h, inner, variant);
}

function communityTemplate(w, h, variant) {
  const inner = `
    <div class="content">
      <div class="flex-grow" style="display:flex; flex-direction:column; justify-content:center;">
        <div style="display:flex; align-items:center; gap:24px; margin-bottom:40px;">
          <div class="avatar">${pinwheelWhite}</div>
          <div>
            <div style="font-family:'Goldplay',sans-serif; font-weight:700; font-size:30px; color:#FFFFFF;">@alice.rdd</div>
            <div style="font-family:'Goldplay',sans-serif; font-weight:500; font-size:22px; color:rgba(255,255,255,0.65); margin-top:4px;">Community spotlight</div>
          </div>
        </div>
        <div class="quote">
          <span class="open-mark">"</span>
          I started tipping friends for their music posts. Now we're paying each other for kindness.
        </div>
      </div>
    </div>
    <div class="tagline-corner">The Social Currency</div>
  `;
  return sharedFrame(w, h, inner, variant);
}

// ---- VERTICAL STORY TEMPLATES (1080×1920) ----
// Story formats have UI chrome (profile, close button, reactions) top and bottom,
// so critical content stays in the centre ~70% of the height.

function storyAnnouncementTemplate(w, h, variant) {
  // Safe content zone: top 250px UI, bottom 250px UI → centre 1420px tall
  const inner = `
    <div class="content" style="padding:120px 80px; justify-content:space-between;">
      <div style="flex-shrink:0; height:250px;"></div>
      <div style="display:flex; flex-direction:column; justify-content:center; flex:1;">
        <div class="eyebrow" style="font-size:26px;">Announcement</div>
        <h1 class="headline" style="font-size:112px;">ReddCoin<br/>Protocol v3<br/>is live.</h1>
        <p class="supporting" style="font-size:38px;">Faster stakes, lower fees, and a smoother experience.</p>
      </div>
      <div style="flex-shrink:0; height:250px;"></div>
    </div>
    <div class="tagline-corner" style="font-size:26px;">The Social Currency</div>
  `;
  return sharedFrame(w, h, inner, variant);
}

function storyStatsTemplate(w, h, variant) {
  const inner = `
    <div class="content" style="padding:120px 80px;">
      <div style="flex-shrink:0; height:250px;"></div>
      <div style="display:flex; flex-direction:column; justify-content:center; flex:1; align-items:flex-start;">
        <div class="eyebrow" style="font-size:28px;">Network milestone</div>
        <div class="big-number" style="font-size:280px;"><span class="unit">Ɍ</span>1.2M</div>
        <div class="number-label" style="font-size:42px; margin-top:20px;">tipped this quarter</div>
      </div>
      <div style="flex-shrink:0; height:250px;"></div>
    </div>
    <div class="tagline-corner" style="font-size:26px;">The Social Currency</div>
  `;
  return sharedFrame(w, h, inner, variant);
}

function storyQuoteTemplate(w, h, variant) {
  const inner = `
    <div class="content" style="padding:120px 80px;">
      <div style="flex-shrink:0; height:250px;"></div>
      <div style="display:flex; flex-direction:column; justify-content:center; flex:1;">
        <div class="quote" style="font-size:64px;">
          <span class="open-mark" style="font-size:200px;">"</span>
          Tipping a creator with ReddCoin feels like handing a friend a coffee — instant, personal, and warm.
        </div>
        <div class="attribution" style="font-size:28px;">— Ana M., community member</div>
      </div>
      <div style="flex-shrink:0; height:250px;"></div>
    </div>
    <div class="tagline-corner" style="font-size:26px;">The Social Currency</div>
  `;
  return sharedFrame(w, h, inner, variant);
}

// ---- LANDSCAPE CARD TEMPLATES (1200×630) ----
// Twitter cards, LinkedIn link previews, Open Graph images. Image sits next to
// link text so the composition should read at a glance.

function landscapeAnnouncementTemplate(w, h, variant) {
  const inner = `
    <div class="content" style="padding:60px; justify-content:center;">
      <div class="eyebrow" style="font-size:18px;">Announcement</div>
      <h1 class="headline" style="font-size:72px;">ReddCoin Protocol v3 is live.</h1>
      <p class="supporting" style="font-size:24px; max-width:720px;">Faster stakes, lower fees, and a smoother experience for the whole community.</p>
    </div>
    <div class="tagline-corner" style="font-size:18px; right:60px; bottom:60px;">The Social Currency</div>
  `;
  // Override logo position for landscape (smaller, tighter)
  return sharedFrame(w, h, inner, variant).replace(
    /\.logo-corner\s*\{[^}]+\}/,
    '.logo-corner { position: absolute; left: 60px; bottom: 60px; height: 56px; }'
  );
}

function landscapeStatsTemplate(w, h, variant) {
  const inner = `
    <div class="content" style="padding:60px; justify-content:center; align-items:flex-start;">
      <div class="eyebrow" style="font-size:18px;">Network milestone</div>
      <div class="big-number" style="font-size:160px;"><span class="unit">Ɍ</span>1.2M</div>
      <div class="number-label" style="font-size:26px;">tipped across the community this quarter</div>
    </div>
    <div class="tagline-corner" style="font-size:18px; right:60px; bottom:60px;">The Social Currency</div>
  `;
  return sharedFrame(w, h, inner, variant).replace(
    /\.logo-corner\s*\{[^}]+\}/,
    '.logo-corner { position: absolute; left: 60px; bottom: 60px; height: 56px; }'
  );
}

// ---- RUN ----
const baseTemplates = [
  // Square posts (1080×1080)
  { name: 'square-announcement',   w: 1080, h: 1080, html: announcementTemplate },
  { name: 'square-quote',          w: 1080, h: 1080, html: quoteTemplate },
  { name: 'square-stats',          w: 1080, h: 1080, html: statsTemplate },
  { name: 'square-community',      w: 1080, h: 1080, html: communityTemplate },
  // Vertical stories (1080×1920)
  { name: 'story-announcement',    w: 1080, h: 1920, html: storyAnnouncementTemplate },
  { name: 'story-quote',           w: 1080, h: 1920, html: storyQuoteTemplate },
  { name: 'story-stats',           w: 1080, h: 1920, html: storyStatsTemplate },
  // Landscape cards (1200×630)
  { name: 'landscape-announcement', w: 1200, h: 630, html: landscapeAnnouncementTemplate },
  { name: 'landscape-stats',        w: 1200, h: 630, html: landscapeStatsTemplate },
];

// Generate both watermark variants — white (subtle) and colour (branded).
// File naming: the default "white" variant keeps the original filename for
// back-compat; colour variants append "-colour" to the name.
const templates = baseTemplates.flatMap(t => [
  { ...t, variant: 'white',  filename: `${t.name}` },
  { ...t, variant: 'colour', filename: `${t.name}-colour` },
]);

(async () => {
  const browser = await chromium.launch();
  for (const t of templates) {
    const page = await browser.newPage({ viewport: { width: t.w, height: t.h } });
    await page.setContent(t.html(t.w, t.h, t.variant), { waitUntil: 'load' });
    await page.waitForTimeout(200); // font render
    const outPath = path.join(postsDir, `ReddCoin-Post-${t.filename}-${t.w}x${t.h}.png`);
    await page.screenshot({ path: outPath, clip: { x: 0, y: 0, width: t.w, height: t.h } });
    await page.close();
    console.log(`  ${t.filename} ${t.w}x${t.h}`);
  }
  await browser.close();

  // Rebuild social pack zip
  const zipPath = path.join(root, 'assets', 'ReddCoin-Social-Pack.zip');
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  execSync(`cd "${path.join(root, 'assets')}" && zip -r "${zipPath}" social/ favicons/`, { stdio: 'inherit' });
  console.log(`\nReddCoin-Social-Pack.zip updated`);
})();
