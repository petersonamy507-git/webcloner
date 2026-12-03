/**
 * Re-crawl the original page in a real browser, compare it with the cloned page and list
 * what the clone is missing (sections, text, images). With fix=true, missing sections are
 * copied from the live render into the clone and their assets are downloaded.
 */
import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';
import { resolveChromePath } from './PuppeteerCloner.mjs';
import { dismissOverlays } from './browser-guard.mjs';
import { repairMissingLocalFiles } from './clone-postprocess.mjs';
import { stripThirdPartyWidgets } from './widget-strip.mjs';
import { detectSiteOrigin, loadCloneMeta, pageFileToOriginalUrl } from './site-origin.mjs';

const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
const baseName = (u) => {
  try { return decodeURIComponent(new URL(u, 'http://x/').pathname.split('/').pop() || '').toLowerCase(); } catch { return ''; }
};

async function snapshotOriginal(url) {
  const puppeteer = (await import('puppeteer')).default;
  const executablePath = resolveChromePath(puppeteer);
  const browser = await puppeteer.launch({ headless: 'new', executablePath, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    try { await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 }); } catch { /* use what loaded */ }
    await dismissOverlays(page, {}).catch(() => {});
    await page.evaluate(async () => {
      await new Promise((resolve) => {
        let y = 0;
        const t = setInterval(() => {
          window.scrollBy(0, 600); y += 600;
          if (y >= document.body.scrollHeight) { clearInterval(t); window.scrollTo(0, 0); resolve(); }
        }, 120);
        setTimeout(() => { clearInterval(t); resolve(); }, 8000);
      });
    });
    await new Promise((r) => setTimeout(r, 800));
    return await page.evaluate(() => {
      const skip = /popup|modal|cookie|launcher|zopim|zendesk|intercom|drift|tawk|crisp|chat-widget|overlay|newsletter/i;
      const abs = (el) => {
        el.querySelectorAll('img, source, video, audio, iframe').forEach((n) => {
          ['src', 'data-src', 'poster'].forEach((a) => { if (n.getAttribute(a)) n.setAttribute(a, new URL(n.getAttribute(a), location.href).href); });
          if (n.currentSrc && n.tagName === 'IMG') n.setAttribute('src', n.currentSrc);
          n.removeAttribute('srcset'); n.removeAttribute('loading');
        });
        el.querySelectorAll('a[href]').forEach((a) => { try { a.setAttribute('href', new URL(a.getAttribute('href'), location.href).href); } catch { /* keep */ } });
        el.querySelectorAll('script, noscript').forEach((n) => n.remove());
        return el;
      };
      const roots = [];
      const main = document.querySelector('main') || document.body;
      const level = [...main.children];
      (main === document.body ? level : [...document.body.children]).forEach((c) => {
        if (c !== main && /^(HEADER|NAV|FOOTER)$/.test(c.tagName)) roots.push(c);
      });
      level.forEach((c) => roots.push(c));
      const sections = roots.filter((el, i) => roots.indexOf(el) === i).filter((el) => {
        if (/^(SCRIPT|STYLE|NOSCRIPT|LINK|IFRAME)$/.test(el.tagName)) return false;
        if (skip.test(`${el.id} ${el.className}`)) return false;
        const cs = getComputedStyle(el);
        return cs.display !== 'none' && cs.position !== 'fixed';
      }).map((el, i) => {
        const text = (el.innerText || '').replace(/\s+/g, ' ').trim();
        const heading = el.querySelector('h1,h2,h3,h4')?.innerText?.trim() || '';
        const images = [...el.querySelectorAll('img')].map((n) => n.currentSrc || n.src).filter(Boolean);
        return { index: i, tag: el.tagName.toLowerCase(), id: el.id || '', heading, key: heading || text.slice(0, 80), text, textLength: text.length, images, html: abs(el.cloneNode(true)).outerHTML };
      });
      return { title: document.title, sections };
    });
  } finally {
    await browser.close().catch(() => {});
  }
}

function localize(html, siteOrigin, pageFile) {
  const depth = path.posix.dirname(pageFile.replace(/\\/g, '/')).split('/').filter((p) => p && p !== '.').length;
  const prefix = '../'.repeat(depth);
  const escaped = siteOrigin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return html
    .replace(new RegExp(`(src|poster|data-src)="${escaped}/`, 'g'), `$1="${prefix}`)
    .replace(new RegExp(`href="${escaped}/?"`, 'g'), `href="${prefix || ''}index.html"`);
}

export async function recrawlCompareSite(siteDir, { page = 'index.html', fix = false } = {}) {
  const pagePath = path.join(siteDir, page);
  if (!fs.existsSync(pagePath)) throw new Error(`Page not found: ${page}`);
  const siteOrigin = detectSiteOrigin(siteDir);
  const meta = loadCloneMeta(siteDir);
  const originalUrl = pageFileToOriginalUrl(page, siteOrigin, meta?.sourceUrl);
  if (!originalUrl) throw new Error('Original site URL not found. Re-clone the website or add clone-meta.json with sourceUrl.');

  const original = await snapshotOriginal(originalUrl);
  let cloneHtml = fs.readFileSync(pagePath, 'utf8');
  const $ = cheerio.load(cloneHtml, { decodeEntities: false });
  $('script, style, noscript').remove();
  const cloneText = norm($('body').text());
  const cloneRefs = new Set();
  cloneHtml.replace(/(?:src|data-src|srcset|href|poster|url\()\s*[=(]?\s*["']?([^"'\s)>,]+\.(?:png|jpe?g|gif|webp|svg|avif|mp4|webm))/gi, (_, u) => { cloneRefs.add(baseName(u)); return ''; });

  const missingSections = [];
  const missingImages = [];
  original.sections.forEach((sec, i) => {
    const key = norm(sec.key);
    const textMissing = key.length >= 12 && !cloneText.includes(key.slice(0, 60));
    const imgGone = sec.images.filter((u) => baseName(u) && !cloneRefs.has(baseName(u)));
    if (textMissing && (sec.textLength > 40 || sec.images.length)) missingSections.push({ ...sec, i });
    else imgGone.forEach((u) => missingImages.push({ section: sec.key.slice(0, 60), src: u }));
  });

  const report = {
    page,
    originalUrl,
    originalSections: original.sections.length,
    missingSections: missingSections.map((s) => ({ heading: s.key.slice(0, 80), tag: s.tag, textLength: s.textLength, images: s.images.length })),
    missingImages: missingImages.slice(0, 50),
    fixed: false,
    summary: '',
  };

  if (fix && (missingSections.length || missingImages.length)) {
    let html = cloneHtml;
    for (const sec of missingSections) {
      const piece = stripThirdPartyWidgets(localize(sec.html, siteOrigin, page));
      const prev = original.sections[sec.i - 1];
      const anchor = prev ? findSectionEnd(html, prev) : -1;
      if (anchor > -1) html = html.slice(0, anchor) + '\n' + piece + html.slice(anchor);
      else if (/<footer\b/i.test(html)) html = html.replace(/<footer\b/i, `${piece}\n<footer`);
      else html = html.replace(/<\/body>/i, `${piece}\n</body>`);
    }
    fs.writeFileSync(pagePath, html);
    await repairMissingLocalFiles(siteDir, siteOrigin).catch(() => {});
    report.fixed = true;
  }
  report.summary = !report.missingSections.length && !report.missingImages.length
    ? 'The clone matches the original page: no missing sections or images found.'
    : `${report.missingSections.length} missing section(s), ${missingImages.length} missing image(s)${report.fixed ? ' — missing sections were restored from the original.' : '.'}`;
  return report;
}

/** Position just after the clone element whose text starts like the previous original section. */
function findSectionEnd(html, prev) {
  const $ = cheerio.load(html, { decodeEntities: false });
  const needle = norm(prev.key).slice(0, 60);
  if (needle.length < 8) return -1;
  let found = null;
  $('body').children().each((_, el) => {
    if (found) return;
    if (norm($(el).text()).includes(needle)) found = $.html(el);
  });
  if (!found) return -1;
  const at = html.indexOf(found);
  return at > -1 ? at + found.length : -1;
}
