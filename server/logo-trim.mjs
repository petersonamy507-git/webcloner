/**
 * AI logos arrive on a white canvas with wide margins. Fitted into the old logo's box, the
 * margins shrink the artwork. This removes the outer background (made transparent) and crops
 * to the artwork, so a new logo shows as large as the one it replaces. Pixels are processed
 * in headless Chrome, which the cloner already uses.
 */
import fs from 'fs';
import path from 'path';
import { resolveChromePath } from './PuppeteerCloner.mjs';

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

function trimInPage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('unreadable image'));
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, w, h);
      const px = data.data;
      const isBackground = (i) => px[i * 4 + 3] < 10 || (px[i * 4] > 238 && px[i * 4 + 1] > 238 && px[i * 4 + 2] > 238);
      // Flood from the border, so white that is part of the artwork stays.
      const seen = new Uint8Array(w * h);
      const stack = [];
      const push = (i) => { if (!seen[i] && isBackground(i)) { seen[i] = 1; stack.push(i); } };
      for (let x = 0; x < w; x += 1) { push(x); push((h - 1) * w + x); }
      for (let y = 0; y < h; y += 1) { push(y * w); push(y * w + w - 1); }
      while (stack.length) {
        const i = stack.pop();
        px[i * 4 + 3] = 0;
        const x = i % w;
        if (x > 0) push(i - 1);
        if (x < w - 1) push(i + 1);
        if (i >= w) push(i - w);
        if (i < w * (h - 1)) push(i + w);
      }
      let left = w; let top = h; let right = -1; let bottom = -1;
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (px[(y * w + x) * 4 + 3] > 24) {
            if (x < left) left = x;
            if (x > right) right = x;
            if (y < top) top = y;
            if (y > bottom) bottom = y;
          }
        }
      }
      if (right < left) { reject(new Error('blank image')); return; }
      ctx.putImageData(data, 0, 0);
      const out = document.createElement('canvas');
      out.width = right - left + 1;
      out.height = bottom - top + 1;
      out.getContext('2d').drawImage(canvas, left, top, out.width, out.height, 0, 0, out.width, out.height);
      resolve(out.toDataURL('image/png'));
    };
    img.src = dataUrl;
  });
}

/**
 * Trim the given site-relative logo files. Returns the new paths (`…-trim.png`) in the same
 * order; a file that can't be processed keeps its original path.
 */
export async function trimLogos(siteDir, relPaths) {
  const todo = relPaths.some((rel) => !/-trim\.png$/i.test(rel) && MIME[path.extname(rel).toLowerCase()]);
  if (!todo) return relPaths;
  let browser;
  try {
    const puppeteer = (await import('puppeteer')).default;
    browser = await puppeteer.launch({ headless: 'new', executablePath: resolveChromePath(puppeteer), args: ['--no-sandbox'] });
    const page = await browser.newPage();
    const out = [];
    for (const rel of relPaths) {
      const mime = MIME[path.extname(rel).toLowerCase()];
      if (!mime || /-trim\.png$/i.test(rel)) { out.push(rel); continue; }
      try {
        const source = `data:${mime};base64,${fs.readFileSync(path.join(siteDir, rel)).toString('base64')}`;
        const result = await page.evaluate(trimInPage, source);
        const next = rel.replace(/\.[^.]+$/, '-trim.png');
        fs.writeFileSync(path.join(siteDir, next), Buffer.from(result.split(',')[1], 'base64'));
        out.push(next);
      } catch (err) {
        console.warn('logo trim skipped:', err.message);
        out.push(rel);
      }
    }
    return out;
  } catch (err) {
    console.warn('logo trim unavailable:', err.message);
    return relPaths;
  } finally {
    await browser?.close().catch(() => {});
  }
}
