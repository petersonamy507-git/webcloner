/**
 * Banners painted into picture files (an orange strip, a white half) can't be recoloured with
 * CSS. Background images that are largely theme colour get a recoloured copy; photos are left
 * alone and the original files are never changed.
 */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer';
import postcss from 'postcss';
import { resolveChromePath } from './PuppeteerCloner.mjs';
import { createRecolor, readableOn } from './theme-engine.mjs';

const CSS_FILE = 'assets/css/cloner-site-theme.css';
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

function cssFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return ['node_modules', 'external'].includes(e.name) ? [] : cssFiles(full);
    return e.name.endsWith('.css') && !e.name.startsWith('cloner-') ? [full] : [];
  });
}

/** Background images used by the site's stylesheets, with the selectors that use them. */
function backgrounds(siteDir) {
  const found = new Map();
  for (const css of cssFiles(siteDir)) {
    let root;
    try { root = postcss.parse(fs.readFileSync(css, 'utf8')); } catch { continue; }
    root.walkDecls(/^background(-image)?$/, (decl) => {
      for (const [, url] of decl.value.matchAll(/url\(\s*["']?([^"')?#]+)["']?\s*\)/g)) {
        const file = url.startsWith('/') ? path.join(siteDir, url) : path.resolve(path.dirname(css), url);
        if (!MIME[path.extname(file).toLowerCase()] || !file.startsWith(path.resolve(siteDir) + path.sep) || !fs.existsSync(file)) continue;
        const item = found.get(file) || { file, uses: [] };
        item.uses.push({ css, url, selector: decl.parent.selector });
        found.set(file, item);
      }
    });
  }
  return [...found.values()];
}

export async function recolorBanners(siteDir, base, next) {
  const images = backgrounds(path.resolve(siteDir));
  if (!images.length) return 0;
  const recolor = createRecolor(base, next);
  const browser = await puppeteer.launch({ headless: true, executablePath: resolveChromePath(puppeteer), args: ['--no-sandbox'] });
  const textRules = [];
  let changed = 0;
  try {
    const page = await browser.newPage();
    // The page decodes the pixels; the colour decision is the same one the stylesheets use.
    await page.exposeFunction('recolorColors', (colors) => colors.map((c) => recolor(c, 'bg')?.map(Math.round) || null));
    for (const { file, uses } of images) {
      const ext = path.extname(file).toLowerCase();
      const out = await page.evaluate(async (src, mime) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        if (img.width < 600) return null;
        const canvas = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, img.width, img.height);
        const px = data.data;
        const key = (i) => ((px[i] >> 3) << 10) | ((px[i + 1] >> 3) << 5) | (px[i + 2] >> 3);
        const keys = new Set();
        for (let i = 0; i < px.length; i += 4) keys.add(key(i));
        const list = [...keys];
        const mapped = await window.recolorColors(list.map((k) => [((k >> 10) << 3) + 4, (((k >> 5) & 31) << 3) + 4, ((k & 31) << 3) + 4]));
        const table = new Map(list.map((k, i) => [k, mapped[i]]));
        let hits = 0;
        let opaque = 0;
        const sum = [0, 0, 0];
        for (let i = 0; i < px.length; i += 4) {
          if (px[i + 3] < 128) continue;
          opaque += 1;
          const to = table.get(key(i));
          if (!to) continue;
          hits += 1;
          for (let c = 0; c < 3; c++) { sum[c] += to[c]; px[i + c] = to[c]; }
        }
        if (!opaque || hits / opaque < 0.4) return null;
        ctx.putImageData(data, 0, 0);
        return { url: canvas.toDataURL(mime, 0.9), share: hits / opaque, average: sum.map((v) => v / hits) };
      }, `data:${MIME[ext]};base64,${fs.readFileSync(file).toString('base64')}`, MIME[ext]).catch(() => null);
      if (!out) continue;
      const name = `${path.basename(file, ext).replace(/-themed-\d+$/, '')}-themed-${Date.now()}${ext}`;
      fs.writeFileSync(path.join(path.dirname(file), name), Buffer.from(out.url.split(',')[1], 'base64'));
      for (const { css, url, selector } of uses) {
        const text = fs.readFileSync(css, 'utf8');
        fs.writeFileSync(css, text.split(url).join(url.slice(0, url.length - path.basename(url).length) + name));
        if (out.share >= 0.6 && !/:|body|html/.test(selector)) textRules.push({ selector, light: readableOn(out.average)[0] === 255 });
      }
      changed += 1;
    }
  } finally {
    await browser.close();
  }
  const overrides = path.join(siteDir, CSS_FILE);
  if (textRules.length && fs.existsSync(overrides)) {
    const lines = textRules.map(({ selector, light }) => `${selector.split(',').flatMap((s) => ['h1', 'h2', 'h3', 'h4', 'h5', 'p'].map((t) => `${s.trim()} ${t}`)).join(', ')} { color: ${light ? '#ffffff' : '#111111'} !important; }`);
    fs.appendFileSync(overrides, `${lines.join('\n')}\n`);
  }
  return changed;
}
