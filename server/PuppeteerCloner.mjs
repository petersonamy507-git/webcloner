import { unlazyHtml } from './unlazy.mjs';
import { CODES, classifyBlock, hasControl, vlog, waitForHuman } from './human-check.mjs';
import fs from 'fs';
import { rangeProgress, reportProgress } from './progress.mjs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { attachDataSaver, writeRuntimeShim, injectShimTag } from './runtime-shim.mjs';
import { MIME_EXT, postProcessAllPages } from './clone-postprocess.mjs';
import {
  completeChoosers,
  dismissOverlays,
  guardBrowser,
  guardPage,
  mergeReport,
  newAccessReport,
  recordPermissionRequests,
  snapshotHtml,
  waitForContentSettled,
  waitForOverlay,
} from './browser-guard.mjs';
import {
  MAX_PAGES,
  normalizePageUrl,
  normalizeCrawlUrl,
  pageUrlToLocal,
  assetUrlToLocal,
  safeWriteFile,
  sanitizeSavedMap,
  buildPageMap,
  canonicalAssetKey,
  canonicalPageKey,
  rewritePageLinks,
  rewriteFormActions,
  crawlSitePages,
  extractInternalLinks,
  fetchPagesParallel,
  includeOriginalThankYou,
  prioritizeLinks,
} from './crawl-utils.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const SYSTEM_CHROME = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

export function resolveChromePath(puppeteer) {
  const fromEnv = process.env.PUPPETEER_EXECUTABLE_PATH;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;
  try {
    const bundled = puppeteer?.executablePath?.();
    if (bundled && fs.existsSync(bundled)) return bundled;
  } catch { /* use system Chrome */ }
  return SYSTEM_CHROME.find((candidate) => fs.existsSync(candidate));
}

const BLOCKED_URL_RE = /google-analytics|googletagmanager|facebook\.net|hotjar|clarity\.ms|doubleclick|googleads|analytics|tracking|pixel|zendesk|zdassets/i;

function hashStr(s) {
  return crypto.createHash('md5').update(s).digest('hex').slice(0, 8);
}

function removeDir(dir) {
  if (!fs.existsSync(dir)) return;
  for (const item of fs.readdirSync(dir)) {
    const p = path.join(dir, item);
    fs.statSync(p).isDirectory() ? removeDir(p) : fs.unlinkSync(p);
  }
  fs.rmdirSync(dir);
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

/**
 * Load the whole page before anything is captured: wait for the first requests to finish, walk down
 * the page a screen at a time (the page may grow as lazy sections arrive), then wait for fonts and
 * requests again and return to the top. Capped so an endless-scroll page can't hold the clone forever.
 */
async function quickScroll(page, { fast = false } = {}) {
  const idle = (ms) => page.waitForNetworkIdle({ idleTime: 500, timeout: ms }).catch(() => {});
  await idle(fast ? 1000 : 2000);
  await page.evaluate(async (budgetMs, pauseMs) => {
    const started = Date.now();
    const height = () => Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0);
    let y = 0;
    let lastHeight = 0;
    let stable = 0;
    while (Date.now() - started < budgetMs) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, pauseMs));
      const now = height();
      const bottom = y + window.innerHeight >= now - 2;
      if (bottom) {
        stable = now === lastHeight ? stable + 1 : 0;
        if (stable >= 2) break;
        await new Promise((r) => setTimeout(r, pauseMs));
      } else {
        stable = 0;
        y += Math.max(300, Math.floor(window.innerHeight * 0.9));
      }
      lastHeight = now;
    }
    window.scrollTo(0, 0);
  }, fast ? 8000 : 25000, fast ? 100 : 160).catch(() => {});
  await idle(fast ? 1200 : 2500);
  await page.evaluate(() => (document.fonts?.ready || Promise.resolve()).then(() => true)).catch(() => {});
}

function attachAssetSaver(page, outputDir, pageOrigin, saved, stats) {
  page.on('response', async (response) => {
    try {
      const resUrl = response.url();
      const status = response.status();
      if (status < 200 || status >= 400) return;
      if (resUrl.startsWith('data:') || resUrl.startsWith('blob:')) return;
      if (BLOCKED_URL_RE.test(resUrl)) return;

      const ct = response.headers()['content-type'] || '';
      if (ct.includes('text/html')) return;

      let localPath = assetUrlToLocal(resUrl, pageOrigin);
      if (!localPath || localPath.endsWith('/')) return;
      // Extensionless URLs (Next.js /_next/image or /api/images?url=…, CDN resizers) get
      // their type's extension; without one the file would be written as <path>/index.html.
      if (!path.extname(localPath)) {
        const ext = MIME_EXT[ct.split(';')[0].trim().toLowerCase()];
        if (!ext) return;
        localPath += ext;
      }

      const buf = await response.buffer();
      if (!buf?.length) return;
      const head = buf.slice(0, 128).toString('utf8').trim().toLowerCase();
      if (head.startsWith('<!doctype') || head.startsWith('<html')) return;

      const fullPath = path.join(outputDir, localPath);
      safeWriteFile(fullPath, buf);

      saved.set(resUrl, localPath);
      try {
        const href = new URL(resUrl).href;
        saved.set(href, localPath);
        saved.set(canonicalAssetKey(href), localPath);
      } catch { /* ignore */ }

      stats.networkBytes += buf.length;
      stats.networkCount++;
    } catch { /* skip */ }
  });
}

function visibleTextLength(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .length;
}

/**
 * Puppeteer HTML is the DOM after GSAP/Slick have split text and frozen
 * mid-animation (opacity, transforms). The server HTML is what the original
 * site starts from, so scripts can play the same way on the clone.
 * JavaScript-only apps still use the rendered DOM when the source is empty.
 */
function preferSourceHtml(raw, rendered) {
  if (!raw || !/<\s*(?:html|body)\b/i.test(raw)) return rendered;
  const rawLen = visibleTextLength(raw);
  const renderedLen = visibleTextLength(rendered);
  // The server's HTML is cleaner, but only when it already holds the page's content;
  // client-rendered sites send a skeleton and fill it in with JavaScript.
  if (rawLen >= 250 && rawLen >= renderedLen * 0.75) return raw;
  return rendered;
}

const FRAMEWORK_SCRIPT_SRC = /\/_next\/|\/_nuxt\/|\/_app\/immutable\/|\/webpack-runtime-[^"']*\.js|\/page-data\//i;
const FRAMEWORK_INLINE = /self\.__next_f|__NEXT_DATA__|window\.__NUXT__|__nuxt_|___gatsby|__remixContext|__sveltekit|\$_TSR|__TSR_/;
// TanStack Start / React server-rendered pages: the markup is complete, and hydrating it again
// throws away any edit made to it (React error #418) or shows the router's 404 page.
const TSR_MARK = /data-tsr-stream-part|\$_TSR|__TSR_/;

/** A page whose content a client framework (Next.js, Nuxt, Gatsby, SvelteKit, Remix) draws in the browser. */
function isClientFramework(html) {
  return /<script\b[^>]*\bsrc=["'][^"']*(\/_next\/|\/_nuxt\/|\/_app\/immutable\/)/i.test(html) || FRAMEWORK_INLINE.test(html) || TSR_MARK.test(html);
}

/**
 * Keep a rendered snapshot as captured. Offline, the framework runtime would start
 * over: ask for a city again, call the site's API (which the clone doesn't have) and
 * redraw its loading skeletons over the real content. Styles and other scripts stay.
 */
function freezeRenderedPage(html) {
  if (TSR_MARK.test(html)) {
    // The app bundle is a plain module script, so it can't be told apart by its path.
    html = html
      .replace(/<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["'][^"']*["'][^>]*>\s*<\/script>/gi, '')
      .replace(/<script\b[^>]*\bsrc=["'][^"']*["'][^>]*\btype=["']module["'][^>]*>\s*<\/script>/gi, '')
      .replace(/<link\b[^>]*\brel=["']modulepreload["'][^>]*>/gi, '')
      .replace(/<script\b[^>]*data-tsr-stream-part[^>]*>[\s\S]*?<\/script>/gi, '');
  }
  return html
    .replace(/<script\b[^>]*\bsrc=["'][^"']*["'][^>]*>\s*<\/script>/gi, (tag) => (FRAMEWORK_SCRIPT_SRC.test(tag) ? '' : tag))
    .replace(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, (tag, body) => (FRAMEWORK_INLINE.test(body) ? '' : tag))
    .replace(/<link\b[^>]*\brel=["'](?:preload|modulepreload)["'][^>]*>/gi, (tag) => {
      if ((/\bas=["']script["']/i.test(tag) || /modulepreload/i.test(tag)) && FRAMEWORK_SCRIPT_SRC.test(tag)) return '';
      // Image preloads of the site's optimizer (/_next/image, /api/images?url=…) can't load offline.
      if (/\bas=["']image["']/i.test(tag) && /\/(_next\/image|_vercel\/image|api\/images?\/)/i.test(tag)) return '';
      return tag;
    });
}

/**
 * Load the page, get ordinary popups out of the way (screenshotting the page with
 * the popup first), scroll so lazy content loads, then keep the rendered DOM as the
 * site produced it: the guard's own changes are undone in snapshotHtml().
 */
/**
 * Everything after a page has loaded: pick city/store choosers, close popups, scroll and
 * load lazy images, wait for client-rendered content, then snapshot the DOM. `fast` trims
 * the waits for the sub-pages of a full-site clone (choosers are usually answered by then).
 */
async function settleAndSnapshot(page, report, rawHtml, { fast = false } = {}) {
  // City / store / order-type pickers: choose, don't close, or the content never loads.
  const T = (l, t0) => { if (process.env.CLONER_TIMING) console.warn(`[time] ${l} ${((Date.now() - t0) / 1000).toFixed(1)}s`); };
  let t0 = Date.now();
  await completeChoosers(page, report, fast ? { appearWithin: 800 } : {});
  T('choosers', t0); t0 = Date.now();
  await dismissOverlays(page, report);
  T('dismiss1', t0); t0 = Date.now();
  await quickScroll(page, { fast });
  T('scroll', t0); t0 = Date.now();
  await new Promise((r) => setTimeout(r, 600));
  await dismissOverlays(page, report, { rounds: 2 }); // scroll- and timer-triggered popups
  // Image optimizer URLs (Next.js /_next/image, /api/images/…?url=…&w=…) are often refused
  // to automated browsers. Point those images at the original file their url= names.
  await page.evaluate(() => {
    const unwrap = (value) => {
      try {
        const u = new URL(value, location.href);
        if (!/\/(_next\/image|_vercel\/image|api\/images?\/)/i.test(u.pathname)) return null;
        const source = u.searchParams.get('url');
        if (!source || !u.searchParams.has('w')) return null;
        return new URL(source, location.origin).href;
      } catch { return null; }
    };
    document.querySelectorAll('img, picture source').forEach((el) => {
      const srcset = el.getAttribute('srcset') || '';
      const fromSet = srcset.split(/,\s+/).map((p) => unwrap(p.trim().split(/\s+/)[0])).filter(Boolean).pop();
      const target = unwrap(el.getAttribute('src') || '') || fromSet;
      if (!target) return;
      if (fromSet) { el.removeAttribute('srcset'); el.removeAttribute('sizes'); }
      el.setAttribute(el.tagName === 'IMG' ? 'src' : 'srcset', target);
    });
  }).catch(() => {});
  // Lazy images below the fold are only fetched when scrolled to. Load them now, in this
  // browser, because sites behind bot protection refuse the later plain download.
  await page.evaluate(() => {
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      img.setAttribute('data-cloner-lazy', '1');
      img.loading = 'eager';
    });
  }).catch(() => {});
  T('dismiss2+unwrap', t0); t0 = Date.now();
  await waitForContentSettled(page, { timeout: fast ? 7000 : 12000 });
  T('contentSettled', t0); t0 = Date.now();
  await page.waitForFunction(() => [...document.images].every((img) => img.complete), { timeout: fast ? 8000 : 15000 }).catch(() => {});
  T('imagesComplete', t0); t0 = Date.now();
  await page.evaluate(() => {
    document.querySelectorAll('img[data-cloner-lazy]').forEach((img) => {
      img.removeAttribute('data-cloner-lazy');
      img.setAttribute('loading', 'lazy');
    });
  }).catch(() => {});
  await recordPermissionRequests(page, report);

  const rendered = await snapshotHtml(page);
  let html = preferSourceHtml(rawHtml, rendered);
  if (html === rendered && isClientFramework(rendered)) {
    // Frozen pages lose their scripts, so popups the capture answered or closed must stay
    // closed: restoring them (as for normal pages) would leave them stuck on screen.
    const settled = await snapshotHtml(page, { keepDismissed: true }).catch(() => rendered);
    html = freezeRenderedPage(settled);
  } else if (html !== rendered && isClientFramework(html)) {
    // The server's own HTML was kept because it already holds the content. It still ships the
    // framework runtime, which can't start under /cloned/<folder>/ (wrong path, no API) and ends in
    // "Application error: a client-side exception has occurred". Freeze it the same way.
    html = freezeRenderedPage(html);
  }
  // Put the real pictures where lazy-loading placeholders (spinners) are.
  html = unlazyHtml(html).html;
  return { html, rendered };
}

async function captureHomepage(page, url, { report, screenshotDir, manualCheck = false } = {}) {
  let rawHtml = '';
  const captureDocument = async (response) => {
    try {
      if (response.request().resourceType() !== 'document') return;
      if (response.status() < 200 || response.status() >= 300) return;
      const text = await response.text();
      if (text && text.length > rawHtml.length) rawHtml = text;
    } catch { /* body already consumed */ }
  };
  page.on('response', captureDocument);
  try {
    let response = null;
    try {
      response = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
    } catch (err) {
      if (!page.url() || page.url() === 'about:blank') throw err;
    }
    const status = response?.status?.() || 0;
    if (status === 401 || status === 403) {
      mergeReport(report, { restricted: [{ kind: status === 401 ? 'sign-in' : 'forbidden', text: `The site answered HTTP ${status}.` }] });
    }

    reportProgress(12, 'Checking for popups and permission prompts');
    const first = await waitForOverlay(page, 3000);
    mergeReport(report, { restricted: first.restricted });
    if (screenshotDir && first.overlays.some((o) => o.kind !== 'backdrop')) {
      try {
        fs.mkdirSync(screenshotDir, { recursive: true });
        await page.screenshot({ path: path.join(screenshotDir, 'desktop-popup.jpg'), type: 'jpeg', quality: 78 });
        report.popupScreenshot = true;
      } catch (err) {
        console.warn('popup screenshot skipped:', err.message);
      }
    }
    // A challenge screen, or a refusal (403 / 429 / 503) with next to nothing on it.
    const refused = async () => [403, 429, 503].includes(status)
      && await page.evaluate(() => (document.body?.innerText || '').trim().length < 700).catch(() => false);
    if (await isBotCheckPage(page) || await refused()) {
      // Some checks clear by themselves for an ordinary page load: give it a moment.
      await new Promise((resolve) => setTimeout(resolve, 8000));
      const stuck = (await isBotCheckPage(page)) || (await refused());
      if (stuck) {
        if (!manualCheck) {
          const why = status && status !== 200 ? `The website answered HTTP ${status}. ` : '';
          throw Object.assign(new Error(`${why}${BOT_CHECK_MESSAGE}`), { botCheck: true, code: BLOCKED_CODE });
        }
        await waitForPerson(page, url);
        // Load the real page again, so the saved HTML is the website and not the check.
        rawHtml = '';
        const again = await page.goto(url, { waitUntil: 'load', timeout: 45000 }).catch(() => null);
        // Cloning continues only if the site now actually lets this browser in.
        const code = again?.status?.() || 0;
        const empty = await page.evaluate(() => (document.body?.innerText || '').trim().length < 700).catch(() => true);
        if (await isBotCheckPage(page) || ([403, 429, 503].includes(code) && empty)) {
          const text = await page.evaluate(() => `${document.title}\n${(document.body?.innerText || '').trim()}`).catch(() => '');
          const kind = classifyBlock(text, code);
          vlog('access-still-blocked', { status: code, code: kind });
          throw Object.assign(new Error(`The check was completed but the site still does not allow access${code ? ` (HTTP ${code})` : ''}, so it was not cloned.`), { code: kind });
        }
        vlog('access-granted', { status: code });
        report.restricted = report.restricted.filter((r) => !['captcha', 'forbidden'].includes(r.kind));
      }
    }
    const { html } = await settleAndSnapshot(page, report, rawHtml);
    const finalUrl = normalizeCrawlUrl(page.url()) || url;
    return { html, finalUrl };
  } finally {
    page.off('response', captureDocument);
  }
}

const BOT_CHECK = /checking your browser|verify(ing)? (that )?you('| a)re (a )?human|i am human|are you a robot|just a moment|attention required/i;

/** True when the whole page is only the site's "are you human?" screen, not the website. */
export async function isBotCheckPage(page) {
  const seen = await page.evaluate(() => ({ title: document.title, text: (document.body?.innerText || '').trim() })).catch(() => null);
  return Boolean(seen) && seen.text.length < 700 && BOT_CHECK.test(`${seen.title}\n${seen.text}`);
}

export const BLOCKED_CODE = CODES.blocked;
export const BOT_CHECK_MESSAGE = 'Authorized access required. Allowlist the cloning server IP. '
  + 'This website blocks automated tools with an "are you human?" check, so it was not cloned. '
  + 'If it is your site or you have the owner\'s permission, ask for this server\'s IP address to be allowed (or the check paused) and clone again.';

/** A person completes the check, in the open window or in the live view. Nothing here touches it. */
async function waitForPerson(page, url) {
  if (!hasControl()) {
    throw Object.assign(new Error(BOT_CHECK_MESSAGE), { code: BLOCKED_CODE });
  }
  await waitForHuman(page, {
    url,
    stillBlocked: async (tab) => {
      const seen = await tab.evaluate(() => ({ title: document.title, text: (document.body?.innerText || '').trim() }));
      return seen.text.length < 700 && (BOT_CHECK.test(`${seen.title}\n${seen.text}`) || /access denied|forbidden|blocked|press (&|and) hold/i.test(seen.text));
    },
  });
}

/** Load one sub-page in the browser and snapshot it like the home page. */
async function capturePageInBrowser(page, url, report) {
  let rawHtml = '';
  const captureDocument = async (response) => {
    try {
      if (response.request().resourceType() !== 'document' || response.request().frame() !== page.mainFrame()) return;
      if (response.status() < 200 || response.status() >= 300) return;
      const text = await response.text();
      if (text) rawHtml = text;
    } catch { /* body already consumed */ }
  };
  page.on('response', captureDocument);
  try {
    const response = await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    const status = response?.status?.() || 0;
    if (status >= 400) {
      const title = await page.title().catch(() => '');
      const botCheck = [403, 429, 503].includes(status) && /attention required|just a moment|access denied|cloudflare|captcha|verify/i.test(title);
      return { blocked: botCheck, status };
    }
    await waitForOverlay(page, 1200);
    const { html, rendered } = await settleAndSnapshot(page, report, rawHtml, { fast: true });
    return { html, rendered, finalUrl: normalizeCrawlUrl(page.url()) || url };
  } finally {
    page.off('response', captureDocument);
  }
}

const CRAWL_TABS = Number(process.env.CLONER_CRAWL_TABS) || 3;
const debug = (...args) => { if (process.env.CLONER_DEBUG) console.warn('[crawl]', ...args); };

/**
 * Full-site crawl in the real browser: every page is rendered like the home page (choosers,
 * popups, lazy images, client-rendered content) and its files come from the browser's own
 * network traffic, so bot-protected and JavaScript-built sites clone completely. Links are
 * read from the rendered page too, which catches menus built by scripts. A page the browser
 * can't load falls back to a plain request.
 */
async function crawlWithBrowser({ browser, newTab, homeHtml, homeRendered, homeFinalUrl, origin, maxPages, report, onPage }) {
  const pageEntries = new Map();
  const homeNorm = normalizeCrawlUrl(homeFinalUrl);
  if (!homeNorm) return pageEntries;
  pageEntries.set(homeNorm, { html: homeHtml, finalUrl: homeFinalUrl });

  const seen = new Set([homeNorm]);
  const queued = new Set();
  const frontier = [];
  const addLinks = (html, pageUrl) => {
    if (!html) return;
    for (const link of extractInternalLinks(html, pageUrl, origin)) {
      if (link && !seen.has(link) && !queued.has(link)) { queued.add(link); frontier.push(link); }
    }
  };
  addLinks(homeHtml, homeFinalUrl);
  addLinks(homeRendered, homeFinalUrl);
  debug('start', { home: homeNorm, frontier: [...frontier], maxPages });

  let active = 0;
  const blocked = [];
  let blockedInRow = 0;
  const takeNext = () => {
    if (!frontier.length) return null;
    const ordered = prioritizeLinks(frontier);
    const next = ordered[0];
    frontier.splice(frontier.indexOf(next), 1);
    return next;
  };

  const worker = async () => {
    let tab = null;
    try {
      tab = await newTab();
      while (pageEntries.size < maxPages) {
        const url = takeNext();
        if (!url) {
          if (active === 0) break;          // nothing queued and nobody can add more
          await new Promise((r) => setTimeout(r, 300));
          continue;
        }
        if (seen.has(url)) continue;
        seen.add(url);
        active += 1;
        try {
          let result = null;
          try {
            result = await capturePageInBrowser(tab, url, report);
          } catch (err) {
            console.warn(`Browser capture failed for ${url}: ${err.message}`);
          }
          if (result?.blocked) {
            // The site's bot check refused this page. It is not bypassed: the page is skipped,
            // and after a few in a row the crawl stops instead of hammering the site.
            blocked.push(url);
            if (++blockedInRow >= 3) frontier.length = 0;
            continue;
          }
          if (result && !result.html) result = null;
          blockedInRow = 0;
          if (!result) {
            const [plain] = await fetchPagesParallel([url], 1, 1);
            if (plain) result = { html: plain.html, rendered: '', finalUrl: plain.finalUrl };
          }
          debug('captured', url, result ? { finalUrl: result.finalUrl, html: result.html.length } : 'failed');
          if (!result || pageEntries.size >= maxPages) continue;
          const finalNorm = normalizeCrawlUrl(result.finalUrl);
          // An alias that redirects to a page already cloned (e.g. /e-book -> home).
          if (finalNorm && finalNorm !== url && pageEntries.has(finalNorm)) continue;
          if (finalNorm) seen.add(finalNorm);
          pageEntries.set(url, { html: result.html, finalUrl: result.finalUrl });
          onPage?.(pageEntries.size, maxPages);
          addLinks(result.html, result.finalUrl);
          addLinks(result.rendered, result.finalUrl);
        } finally {
          active -= 1;
        }
      }
    } finally {
      await tab?.close().catch(() => {});
    }
  };

  await Promise.all(Array.from({ length: CRAWL_TABS }, worker));
  if (blocked.length) {
    const more = frontier.length ? ` and ${frontier.length} more were not tried` : '';
    mergeReport(report, { restricted: [{ kind: 'bot-check',
      text: `${blocked.length} page(s) were blocked by the site's bot protection${more}; only pages it allowed were cloned.` }] });
  }
  return pageEntries;
}

const DEVICES = [
  { name: 'desktop', width: 1440, height: 900, isMobile: false },
  { name: 'tablet', width: 768, height: 1024, isMobile: true },
  { name: 'mobile', width: 390, height: 844, isMobile: true },
];
const MAX_SHOT_HEIGHT = 3600;

/** Desktop, tablet and mobile screenshots of the original page, for reference and comparison. */
async function captureDeviceScreenshots(page, dir, report) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [index, device] of DEVICES.entries()) {
    reportProgress(21 + index * 3, `Capturing ${device.name} screenshot`);
    try {
      await page.evaluate(() => { window.__clonerSameLoad = true; });
      await page.setViewport({ width: device.width, height: device.height, isMobile: device.isMobile, hasTouch: device.isMobile, deviceScaleFactor: 1 });
      // Switching to a touch device reloads the page, which brings its popups back.
      const reloaded = await page.evaluate(() => !window.__clonerSameLoad).catch(() => true);
      if (reloaded) {
        await page.waitForFunction(() => document.readyState === 'complete', { timeout: 20000 }).catch(() => {});
        await waitForOverlay(page, 3000);
        await dismissOverlays(page, report);
        await quickScroll(page);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await new Promise((r) => setTimeout(r, 900));
      // Popups that only show on this layout, or on a timer.
      await dismissOverlays(page, report, { rounds: 2, settle: 400 });
      const height = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0));
      await page.screenshot({
        path: path.join(dir, `${device.name}.jpg`),
        type: 'jpeg',
        quality: 78,
        clip: { x: 0, y: 0, width: device.width, height: Math.max(device.height, Math.min(height, MAX_SHOT_HEIGHT)) },
        captureBeyondViewport: true,
      });
    } catch (err) {
      console.warn(`${device.name} screenshot skipped:`, err.message);
    }
  }
}

export async function puppeteerClone(url, folderName, options = {}) {
  let puppeteer;
  try {
    puppeteer = await import('puppeteer');
  } catch {
    throw new Error('Puppeteer not installed. Run: npm install puppeteer');
  }

  const maxPages = options.maxPages || MAX_PAGES;
  const pageUrl = normalizePageUrl(url);
  const outputDir = path.join(ROOT, 'cloned', folderName);
  const saved = new Map();
  const stats = { networkBytes: 0, networkCount: 0 };
  let pageOrigin = new URL(pageUrl).origin;
  const access = newAccessReport();
  const sessionCookies = options.sessionCookies || [];
  access.session = sessionCookies.length > 0;

  if (fs.existsSync(outputDir)) removeDir(outputDir);
  fs.mkdirSync(outputDir, { recursive: true });

  const executablePath = resolveChromePath(puppeteer.default);
  if (!executablePath) throw new Error('Chrome not found. Install Google Chrome or run: npx puppeteer browsers install chrome');

  // The app's live view is used whenever the job has one; otherwise a window opens where there is a screen.
  const visibleWindow = Boolean(options.manualCheck && !hasControl() && (process.platform !== 'linux' || process.env.DISPLAY));
  let browser = await puppeteer.default.launch({
    // With a screen a person can use the window; elsewhere they use the live view in the app.
    headless: !visibleWindow,
    executablePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  guardBrowser(browser, access);

  /** A browser tab set up for capture: guarded, desktop-sized, trackers blocked, files saved. */
  const newTab = async () => {
    const tab = await browser.newPage();
    await guardPage(tab, pageOrigin, access);
    if (sessionCookies.length) await tab.setCookie(...sessionCookies);
    await tab.setViewport({ width: 1440, height: 900 });
    // In the window a person uses, the browser keeps its own identity.
    if (!visibleWindow) {
      await tab.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      );
    }
    await tab.setRequestInterception(true);
    tab.on('request', (req) => {
      if (BLOCKED_URL_RE.test(req.url())) { req.abort(); return; }
      // An access key from the site's owner goes to that site only, never to third parties.
      if (options.accessHeaders) {
        let same = false;
        try { same = new URL(req.url()).origin === pageOrigin; } catch { /* not a URL */ }
        if (same) { req.continue({ headers: { ...req.headers(), ...options.accessHeaders } }); return; }
      }
      req.continue();
    });
    attachAssetSaver(tab, outputDir, pageOrigin, saved, stats);
    attachDataSaver(tab, outputDir);
    return tab;
  };

  try {
    const page = await newTab();

    // Phase 1: Browser capture homepage only (fast)
    reportProgress(8, 'Opening the site in a real browser');
    const { html: homeHtml, finalUrl: homeFinalUrl } = await captureHomepage(page, pageUrl, {
      report: access,
      screenshotDir: options.screenshotDir,
      manualCheck: options.manualCheck,
    });
    reportProgress(20, 'Home page captured');
    const homeRendered = await snapshotHtml(page).catch(() => '');
    if (options.screenshotDir) await captureDeviceScreenshots(page, options.screenshotDir, access);
    await recordPermissionRequests(page, access);

    pageOrigin = new URL(homeFinalUrl).origin;

    // Phase 2+3: every page of the site, rendered in this browser like the home page.
    reportProgress(30, maxPages > 1 ? 'Finding the site\'s pages' : 'Preparing the page');
    const pageEntries = maxPages > 1
      ? await crawlWithBrowser({
        browser,
        newTab,
        homeHtml,
        homeRendered,
        homeFinalUrl,
        origin: pageOrigin,
        maxPages,
        report: access,
        onPage: (done, total) => rangeProgress(30, 55, done, total, `Rendering pages (${done} of up to ${total})`),
      })
      : await crawlSitePages({ homeHtml, homeFinalUrl, origin: pageOrigin, maxPages });
    await browser.close();
    browser = null;

    const pageMap = buildPageMap([...pageEntries.keys()], pageOrigin);
    if (maxPages === 1) {
      for (const key of pageMap.keys()) pageMap.set(key, 'index.html');
    }
    // The home page is always the site root, even when the site redirects "/" somewhere
    // like /en/home. Otherwise there is no index.html to preview, edit or export.
    const homeKey = canonicalPageKey(homeFinalUrl);
    if (homeKey) pageMap.set(homeKey, 'index.html');

    await includeOriginalThankYou({
      pageEntries,
      pageMap,
      origin: pageOrigin,
      homeHtml,
      homeFinalUrl,
    });

    reportProgress(58, 'Downloading images, styles, scripts and fonts');
    // Phase 4: Single batch post-process (assets downloaded once)
    const pagesForProcess = [...pageEntries.entries()].map(([crawlUrl, { html, finalUrl }]) => ({
      html,
      pageUrl: finalUrl,
      sourcePath: pageMap.get(canonicalPageKey(crawlUrl)) || pageUrlToLocal(finalUrl, pageOrigin) || 'index.html',
    }));

    const { pages: processed, filesCount, totalSize: postSize } = await postProcessAllPages({
      outputDir,
      pages: pagesForProcess,
      preSaved: sanitizeSavedMap(saved),
    });

    reportProgress(80, 'Saving pages');
    const useShim = writeRuntimeShim(outputDir);
    // Phase 5: Rewrite internal links and save
    for (const { sourcePath, html } of processed) {
      const crawlUrl = [...pageEntries.keys()].find((url) => {
        const local = pageUrlToLocal(pageEntries.get(url)?.finalUrl || url, pageOrigin);
        return local === sourcePath;
      });
      const finalUrl = (crawlUrl && pageEntries.get(crawlUrl)?.finalUrl) || homeFinalUrl;

      let finalHtml = rewritePageLinks(html, finalUrl, pageOrigin, pageMap, sourcePath);
      finalHtml = rewriteFormActions(finalHtml, finalUrl, pageOrigin, pageMap, sourcePath);
      if (useShim) finalHtml = injectShimTag(finalHtml, sourcePath);

      const fullPath = path.join(outputDir, sourcePath);
      const doctype = finalHtml.includes('<!DOCTYPE') ? '' : '<!DOCTYPE html>\n';
      safeWriteFile(fullPath, doctype + finalHtml);
    }

    const totalSize = stats.networkBytes + postSize;

    return {
      folder: folderName,
      filesDownloaded: filesCount,
      pagesCloned: processed.length,
      totalSize: formatSize(totalSize),
      access,
    };
  } catch (err) {
    if (browser) {
      try { await browser.close(); } catch { /* already closed */ }
    }
    throw err;
  }
}
