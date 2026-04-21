import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const IMAGES_DIR = path.join(ROOT, "images");
const FONTS_DIR = path.join(ROOT, "fonts");

export interface BrandAssets {
  pinwheelCLR: string;
  pinwheelWhite: string;
  logoWhite: string;
  fontFaceCss: string;
}

let cached: BrandAssets | undefined;

export async function loadBrandAssets(): Promise<BrandAssets> {
  if (cached) return cached;
  const [pinwheelCLR, pinwheelWhite, logoWhite] = await Promise.all([
    readFile(path.join(IMAGES_DIR, "ReddCoin-Pinwheel-CLR-256.svg"), "utf8"),
    readFile(path.join(IMAGES_DIR, "ReddCoin-Pinwheel-White-256.svg"), "utf8"),
    readFile(path.join(IMAGES_DIR, "ReddCoin-Logo-White.svg"), "utf8"),
  ]);
  const fontFaceCss = `
    @font-face { font-family: 'Goldplay'; src: url('file://${path.join(FONTS_DIR, "Goldplay-Regular.woff2")}') format('woff2'); font-weight: 400; font-style: normal; }
    @font-face { font-family: 'Goldplay'; src: url('file://${path.join(FONTS_DIR, "Goldplay-Medium.woff2")}') format('woff2'); font-weight: 500; font-style: normal; }
    @font-face { font-family: 'Goldplay'; src: url('file://${path.join(FONTS_DIR, "Goldplay-SemiBold.woff2")}') format('woff2'); font-weight: 700; font-style: normal; }
  `;
  cached = { pinwheelCLR, pinwheelWhite, logoWhite, fontFaceCss };
  return cached;
}

export interface RenderInput {
  html: string;
  width: number;
  height: number;
  outputPath: string;
}

/**
 * Launch headless Chromium, render the HTML at the requested viewport size,
 * screenshot the full viewport to PNG. Browser is launched per-call —
 * pipeline runs once per blog post so the ~1s startup is not worth caching
 * (and avoids long-lived browser process leaks if we ever go async-per-request).
 */
export async function renderToPng(input: RenderInput): Promise<string> {
  await mkdir(path.dirname(input.outputPath), { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: input.width, height: input.height },
    });
    await page.setContent(input.html, { waitUntil: "load" });
    await page.waitForTimeout(250);
    await page.screenshot({
      path: input.outputPath,
      clip: { x: 0, y: 0, width: input.width, height: input.height },
    });
    await page.close();
  } finally {
    await browser.close();
  }
  return input.outputPath;
}
