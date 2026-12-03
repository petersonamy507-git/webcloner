import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

/**
 * Some sites load JSON / config / API data with fetch() or XHR from another origin (or an
 * endpoint that refuses a page served from a different host). In the clone those calls fail
 * with CORS / mixed-content errors, and animations and dynamic sections never render.
 *
 * While cloning, the browser's own successful fetch/XHR responses are saved under
 * _cloner_data/ and listed in a manifest. cloner-runtime-shim.js, loaded first on every
 * page, answers those same requests from the saved copies.
 */
export const DATA_DIR = '_cloner_data';
const MAX_BYTES = 3 * 1024 * 1024;
const DATA_TYPE_RE = /json|javascript|xml|text\/plain|text\/csv|lottie/i;
const manifests = new Map();

export function normalizeDataKey(url) {
  try {
    const u = new URL(url);
    u.hash = '';
    return u.href;
  } catch { return null; }
}

function extFor(contentType, url) {
  if (/json/i.test(contentType) || /\.json(\?|$)/i.test(url)) return '.json';
  if (/xml/i.test(contentType)) return '.xml';
  if (/javascript/i.test(contentType)) return '.js';
  if (/csv/i.test(contentType)) return '.csv';
  return '.txt';
}

/** Page listener: keep fetch/XHR bodies so the clone can replay them. */
export function attachDataSaver(page, outputDir) {
  if (!manifests.has(outputDir)) manifests.set(outputDir, {});
  const manifest = manifests.get(outputDir);
  page.on('response', async (response) => {
    try {
      const req = response.request();
      const type = req.resourceType();
      if (type !== 'fetch' && type !== 'xhr') return;
      if (req.method() !== 'GET') return;
      const status = response.status();
      if (status < 200 || status >= 300) return;
      const url = response.url();
      if (/^(data|blob):/i.test(url) || /google-analytics|googletagmanager|doubleclick|hotjar|clarity\.ms|facebook|zendesk|zdassets|intercom|sentry|segment|mixpanel|amplitude/i.test(url)) return;
      const ct = response.headers()['content-type'] || '';
      if (!DATA_TYPE_RE.test(ct) && !/\.(json|xml|csv|lottie)(\?|$)/i.test(url)) return;
      const key = normalizeDataKey(url);
      if (!key || manifest[key]) return;
      const buf = await response.buffer();
      if (!buf?.length || buf.length > MAX_BYTES) return;
      const head = buf.slice(0, 64).toString('utf8').trim().toLowerCase();
      if (head.startsWith('<!doctype') || head.startsWith('<html')) return;
      const name = crypto.createHash('md5').update(key).digest('hex').slice(0, 12) + extFor(ct, url);
      const dir = path.join(outputDir, DATA_DIR);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, name), buf);
      manifest[key] = { file: `${DATA_DIR}/${name}`, type: ct.split(';')[0] || 'application/json' };
    } catch { /* body unavailable */ }
  });
}

const SHIM_SOURCE = `/* Cloner runtime shim: replays saved fetch/XHR data so the clone renders offline and cross-origin. */
(function () {
  if (window.__clonerShim) return;
  window.__clonerShim = true;
  var base = (document.currentScript && document.currentScript.src) || '';
  base = base.replace(/cloner-runtime-shim\\.js.*$/, '');
  var manifest = {};
  try {
    var x = new XMLHttpRequest();
    x.open('GET', base + '_cloner_data/manifest.json', false);
    x.send();
    if (x.status === 200) manifest = JSON.parse(x.responseText) || {};
  } catch (e) {}
  function key(u) {
    try { var a = new URL(u, location.href); a.hash = ''; return a.href; } catch (e) { return null; }
  }
  function lookup(u) {
    var k = key(u);
    if (!k) return null;
    if (manifest[k]) return manifest[k];
    // Same request with a cache-busting parameter.
    try {
      var a = new URL(k);
      ['_', 'cb', 'v', 't', 'timestamp', 'nocache'].forEach(function (p) { a.searchParams.delete(p); });
      return manifest[a.href] || null;
    } catch (e) { return null; }
  }
  if (!Object.keys(manifest).length) return;
  var realFetch = window.fetch;
  if (realFetch) {
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      var hit = method === 'GET' ? lookup(url) : null;
      if (hit) return realFetch.call(this, base + hit.file, { credentials: 'same-origin' });
      return realFetch.apply(this, arguments);
    };
  }
  var realOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    var hit = String(method).toUpperCase() === 'GET' ? lookup(url) : null;
    if (hit) { arguments[1] = base + hit.file; }
    return realOpen.apply(this, arguments);
  };
})();
`;

/** After the crawl: write the manifest and the shim, return true when pages should load it. */
export function writeRuntimeShim(outputDir) {
  const manifest = manifests.get(outputDir);
  manifests.delete(outputDir);
  if (!manifest || !Object.keys(manifest).length) return false;
  fs.mkdirSync(path.join(outputDir, DATA_DIR), { recursive: true });
  fs.writeFileSync(path.join(outputDir, DATA_DIR, 'manifest.json'), JSON.stringify(manifest, null, 1));
  fs.writeFileSync(path.join(outputDir, 'cloner-runtime-shim.js'), SHIM_SOURCE);
  return true;
}

/** Load the shim before any other script on the page. */
export function injectShimTag(html, sourcePath) {
  if (html.includes('cloner-runtime-shim.js')) return html;
  const depth = path.posix.dirname(sourcePath.replace(/\\/g, '/')).split('/').filter((p) => p && p !== '.').length;
  const tag = `<script src="${'../'.repeat(depth)}cloner-runtime-shim.js"></script>`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head([^>]*)>/i, `<head$1>${tag}`);
  return tag + html;
}
