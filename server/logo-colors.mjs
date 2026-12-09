/**
 * "Match the website colours to my logo": the colours are read from the logo's own pixels,
 * so nobody has to type hex codes and the AI never has to guess what the file looks like.
 */
import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';
import puppeteer from 'puppeteer';
import { resolveChromePath } from './PuppeteerCloner.mjs';
import { localImageFile } from './image-fit.mjs';

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' };

export function logoColorRequest(prompt) {
  const text = String(prompt || '');
  if (!/\blogo\b/i.test(text) || !/\b(colou?rs?|theme|palette|scheme)\b/i.test(text)) return false;
  // "make the logo white" edits the logo; these ask for the website to follow it.
  return /\b(web\s?site|site|page|theme|scheme|palette)\b|\b(according|match(ing)?|based|from|as per)\b[\s\S]{0,40}\blogo\b/i.test(text);
}

const dataUrl = (file) => `data:${MIME[path.extname(file).toLowerCase()]};base64,${fs.readFileSync(file).toString('base64')}`;

/** The logo the user means: an attached picture, else an uploaded one, else the site's current logo. */
export function findLogo(siteDir, { prompt = '', images = [], assets = [] }) {
  if (images[0]) return { src: images[0], name: 'the attached image' };
  const usable = assets.filter((a) => MIME[path.extname(a.source).toLowerCase()] && fs.existsSync(a.source));
  const named = usable.find((a) => prompt.toLowerCase().includes(String(a.fileName).toLowerCase().replace(/\.\w+$/, '')));
  const uploaded = named || usable.find((a) => a.kind === 'logo' || /logo/i.test(a.fileName))
    || (/\b(new|uploaded|provided|attached)\b/i.test(prompt) ? usable[0] : null);
  if (uploaded) return { src: dataUrl(uploaded.source), name: uploaded.fileName };
  const $ = cheerio.load(fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8'));
  for (const el of $('header img, .navbar-brand img, img').toArray()) {
    const identity = `${$(el).attr('class')} ${$(el).attr('alt')} ${$(el).attr('src')} ${$(el).parent().attr('class')}`;
    if (!/logo|brand/i.test(identity)) continue;
    const file = localImageFile(siteDir, 'index.html', $(el).attr('src'));
    if (file && MIME[path.extname(file).toLowerCase()]) return { src: dataUrl(file), name: 'the current site logo' };
  }
  return null;
}

/** The logo's main colours, most used first: { colorful: [...], dark } */
export async function logoPalette(src) {
  const browser = await puppeteer.launch({ headless: true, executablePath: resolveChromePath(puppeteer), args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    return await page.evaluate(async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const scale = Math.min(1, 400 / Math.max(img.width || 400, img.height || 400));
      const canvas = Object.assign(document.createElement('canvas'), { width: Math.max(1, (img.width || 400) * scale), height: Math.max(1, (img.height || 400) * scale) });
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const groups = new Map();
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] < 200) continue;
        const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const light = (max + min) / 510;
        if (light > 0.92) continue;
        const key = `${r >> 5},${g >> 5},${b >> 5}`;
        const group = groups.get(key) || { n: 0, r: 0, g: 0, b: 0, vivid: max - min > 60, light };
        group.n += 1; group.r += r; group.g += g; group.b += b;
        groups.set(key, group);
      }
      const total = [...groups.values()].reduce((sum, g) => sum + g.n, 0);
      const colors = [...groups.values()].sort((a, b) => b.n - a.n).filter((g) => g.n > total * 0.03).map((g) => ({
        rgb: [g.r, g.g, g.b].map((v) => Math.round(v / g.n)), vivid: g.vivid,
      }));
      const hex = (c) => `#${c.rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      const far = (a, b) => Math.hypot(...a.rgb.map((v, i) => v - b.rgb[i])) > 90;
      const colorful = colors.filter((c) => c.vivid).reduce((list, c) => (list.every((o) => far(o, c)) ? [...list, c] : list), []);
      const dark = colors.find((c) => c.rgb.reduce((s, v) => s + v, 0) < 220);
      return { colorful: colorful.map(hex), dark: dark ? hex(dark) : '' };
    }, src);
  } finally {
    await browser.close();
  }
}

export function themeFromPalette({ colorful, dark }) {
  const primary = colorful[0] || dark;
  if (!primary) return null;
  const shade = (hex, f) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('')}`;
  return { primary, accent: colorful[1] || primary, secondary: dark && dark !== primary ? dark : shade(primary, 0.35) };
}
