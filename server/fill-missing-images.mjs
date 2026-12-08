/**
 * Images that are broken on the original site can't be downloaded, and the clone shows a red
 * "Image missing" box. This makes a related image for each one with AI, from its alt text and
 * the words around it, at the size of the slot. The tag keeps data-ai-filled="<original>"
 * so the substitutes can be found and replaced later.
 */
import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';
import { generateImage, loadGeminiKey } from './gemini-image.mjs';

const MARK = 'cloner/missing-(?:image|background)';
const SKIP_DIRS = new Set(['node_modules', 'vendor', 'laravel', 'php', 'external', 'assets', 'images']);
const LIMIT = Number(process.env.CLONER_AI_IMAGE_LIMIT ?? 20);
// One whole tag: quoted attribute values are consumed whole, so a ">" inside them is safe.
const TAG_RE = /<[a-z][\w-]*(?:\s+[^\s"'<>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*\s*\/?>/gi;

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? (m[1] ?? m[2] ?? '') : '';
};
const clean = (text) => String(text || '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export function pages(dir, rel = '', out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) pages(path.join(dir, entry.name), name, out);
    } else if (/\.html?$/i.test(entry.name)) out.push(name);
  }
  return out;
}

/** What the image is about: its alt/title, else the heading and text of the block around it. */
function describe($, el, original) {
  const $el = $(el);
  const own = clean($el.attr('alt') || $el.attr('title') || $el.attr('aria-label'));
  const block = $el.closest('section, article, li, [class*="section"], [class*="card"], [class*="col-"]');
  let heading = clean(block.find('h1, h2, h3, h4').first().text());
  for (let node = $el; !heading && node.length && node[0].name !== 'body'; node = node.parent()) {
    heading = clean(node.find('h1, h2, h3, h4').first().text());
  }
  const text = clean(block.text() || $el.parent().text()).slice(0, 220);
  const fileWords = path.basename(original).replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').replace(/\b(img|image|bg|\d+)\b/gi, '').trim();
  return { own, heading: heading.slice(0, 100), text, fileWords };
}

function promptFor(info, siteTitle, background) {
  const subject = info.own || info.heading || info.fileWords || siteTitle;
  return [
    background
      ? 'A very pale, faded, low-contrast, almost white wide background image for a business website, with large empty areas and no people in the foreground, so dark text placed on it is easy to read.'
      : 'A realistic, professional image for a business website.',
    siteTitle ? `The website: ${siteTitle}.` : '',
    `The image illustrates: ${subject}.`,
    info.heading && info.heading !== subject ? `Section heading: ${info.heading}.` : '',
    info.text ? `Text around it: ${info.text}` : '',
    'High quality photography or clean illustration. No text, no letters, no logos, no watermark.',
  ].filter(Boolean).join(' ');
}

/** Point every tag that was missing `original` at its new image. */
export function linkFilledImages(siteDir, files, made, washed = new Set()) {
  for (const page of files) {
    const full = path.join(siteDir, page);
    const html = fs.readFileSync(full, 'utf8');
    const out = html.replace(TAG_RE, (tag) => {
      const marker = attr(tag, 'data-missing-asset');
      if (!/^(image|background):/.test(marker)) return tag;
      const original = marker.slice(marker.indexOf(':') + 1).replace(/&amp;/g, '&');
      const rel = made.get(original);
      if (!rel) return tag;
      const ref = path.posix.relative(path.posix.dirname(page), rel);
      const wash = marker.startsWith('background:') && washed.has(original)
        ? 'linear-gradient(rgba(255, 255, 255, 0.88), rgba(255, 255, 255, 0.88)), ' : '';
      return tag
        .replace(/(background(?:-image)?\s*:\s*)(?=url\([^)]*cloner\/missing-(?:image|background))/i, `$1${wash}`)
        .replace(new RegExp(`(?:\\.{1,2}/|/)*assets/${MARK}\\.svg|(?:\\.{1,2}/)*${MARK}\\.svg`, 'g'), ref)
        .replace(/\sdata-missing-asset=/i, ' data-ai-filled=');
    });
    if (out !== html) fs.writeFileSync(full, out);
  }
}

export async function fillMissingImages(siteDir, { limit = LIMIT } = {}) {
  const found = new Map(); // original path -> what to draw
  const files = pages(siteDir);
  for (const page of files) {
    const html = fs.readFileSync(path.join(siteDir, page), 'utf8');
    if (!html.includes('data-missing-asset')) continue;
    const $ = cheerio.load(html);
    const siteTitle = clean($('title').text()).slice(0, 100);
    $('[data-missing-asset]').each((_, el) => {
      const [kind, ...rest] = ($(el).attr('data-missing-asset') || '').split(':');
      const original = rest.join(':');
      if ((kind !== 'image' && kind !== 'background') || !original || found.has(original)) return;
      const width = parseInt($(el).attr('width'), 10);
      const height = parseInt($(el).attr('height'), 10);
      found.set(original, {
        textHeavy: kind === 'background' && clean($(el).text()).length > 200,
        prompt: promptFor(describe($, el, original), siteTitle, kind === 'background'),
        size: width > 8 && height > 8 ? { width, height } : (kind === 'background' ? { width: 16, height: 9 } : { width: 4, height: 3 }),
      });
    });
  }
  const todo = [...found.entries()].slice(0, Math.max(0, limit));
  if (!todo.length) return { success: true, filled: 0, failed: 0, skipped: found.size };
  if (!loadGeminiKey()) throw new Error('GEMINI_API_KEY is not set in .env, so related images cannot be created.');

  const made = new Map();
  let failed = 0;
  let firstError = '';
  const dir = path.join(siteDir, 'images/ai');
  fs.mkdirSync(dir, { recursive: true });
  let next = 0;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (next < todo.length) {
      const index = next++;
      const [original, job] = todo[index];
      try {
        const img = await generateImage(job.prompt, { size: job.size });
        const rel = `images/ai/filled-${Date.now()}-${index + 1}${img.ext || '.png'}`;
        fs.writeFileSync(path.join(siteDir, rel), img.buffer);
        made.set(original, rel);
      } catch (err) {
        failed += 1;
        firstError ||= err.message;
      }
    }
  }));

  linkFilledImages(siteDir, files, made, new Set(todo.filter(([, job]) => job.textHeavy).map(([original]) => original)));

  if (!made.size && failed) throw new Error(`Could not create related images: ${firstError}`);
  return { success: true, filled: made.size, failed, skipped: found.size - todo.length, error: firstError };
}
