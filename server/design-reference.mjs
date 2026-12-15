/**
 * A design to follow: a Figma link, a link to an image of a design, or an uploaded image.
 * Returns pictures for the AI to look at, plus facts read from the file (texts, colours, fonts).
 * Links are fetched only over https and never to private or local addresses.
 */
import dns from 'dns/promises';
import net from 'net';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_IMAGE = 6 * 1024 * 1024;
const MAX_FRAMES = 3;

const FIGMA_NAMES = /^figma[_-]?(access[_-]?)?(api[_-]?)?(key|token)$/i; // FIGMA_ACCESS_TOKEN, figma_key, FIGMA_TOKEN…

function figmaToken(given) {
  const clean = (v) => String(v || '').trim().replace(/^['"`]+|['"`]+$/g, '');
  const direct = clean(given);
  if (direct) return direct;
  for (const [name, value] of Object.entries(process.env)) if (FIGMA_NAMES.test(name) && clean(value)) return clean(value);
  try {
    const env = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
    for (const line of env.split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_-]*)\s*=\s*(.*)$/);
      if (m && FIGMA_NAMES.test(m[1]) && clean(m[2])) return clean(m[2]);
    }
  } catch { /* no .env */ }
  return '';
}

function privateAddress(ip) {
  if (net.isIPv6(ip)) return /^(::1?$|fc|fd|fe80)/i.test(ip) || ip.startsWith('::ffff:');
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254) || a >= 224;
}

async function safeFetch(link, { accept = '*/*', headers = {}, maxBytes = MAX_IMAGE } = {}) {
  const url = new URL(link);
  if (url.protocol !== 'https:') throw new Error('Design links must start with https://');
  const addresses = await dns.lookup(url.hostname, { all: true });
  if (!addresses.length || addresses.some((a) => privateAddress(a.address))) throw new Error('That link points to a private address, which is not allowed.');
  const res = await fetch(url, { headers: { Accept: accept, 'User-Agent': 'WebsiteClonerDesignReader/1.0', ...headers }, redirect: 'manual', signal: AbortSignal.timeout(20000) });
  if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
    return safeFetch(new URL(res.headers.get('location'), url).href, { accept, headers, maxBytes });
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > maxBytes) throw new Error('That file is too large (limit 6 MB).');
  return { res, buffer, type: (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() };
}

const toDataUrl = (buffer, mime) => `data:${mime};base64,${buffer.toString('base64')}`;
const IMAGE_MIME = /^image\/(png|jpe?g|webp|gif)$/;

// ── Figma ────────────────────────────────────────────────────────────────────

const FIGMA_LINK = /^https:\/\/(www\.)?figma\.com\/(file|design|proto|board|make)\/([A-Za-z0-9]+)/;

async function figma(pathname, token) {
  const res = await fetch(`https://api.figma.com/v1${pathname}`, { headers: { 'X-Figma-Token': token }, signal: AbortSignal.timeout(30000) });
  const data = await res.json().catch(() => ({}));
  if (res.status === 403) throw new Error('Figma refused the access token, or this file is not shared with the account the token belongs to.');
  if (res.status === 404) throw new Error('Figma could not find that file. Check the link.');
  if (!res.ok) throw new Error(data.err || data.message || `Figma error (${res.status})`);
  return data;
}

const hexOf = (c, opacity = 1) => (c && opacity > 0.5
  ? `#${[c.r, c.g, c.b].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}` : '');

function facts(frames) {
  const texts = []; const colors = new Map(); const fonts = new Map();
  const walk = (n, depth = 0) => {
    if (!n) return;
    if (n.type === 'TEXT' && n.characters && texts.length < 120) {
      texts.push(`${n.style?.fontSize ? `[${Math.round(n.style.fontSize)}px${n.style.fontWeight >= 600 ? ' bold' : ''}] ` : ''}${n.characters.replace(/\s+/g, ' ').trim().slice(0, 160)}`);
      if (n.style?.fontFamily) fonts.set(n.style.fontFamily, (fonts.get(n.style.fontFamily) || 0) + 1);
    }
    for (const f of n.fills || []) {
      if (f.type === 'SOLID' && f.visible !== false) { const h = hexOf(f.color, f.opacity ?? 1); if (h) colors.set(h, (colors.get(h) || 0) + 1); }
    }
    if (depth < 12) (n.children || []).forEach((c) => walk(c, depth + 1));
  };
  frames.forEach((f) => walk(f));
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
  return `Frames: ${frames.map((f) => `"${f.name}" ${Math.round(f.absoluteBoundingBox?.width || 0)}x${Math.round(f.absoluteBoundingBox?.height || 0)}`).join(', ')}\nColours used most: ${top(colors, 8).join(', ')}\nFonts: ${top(fonts, 3).join(', ')}\nTexts in the design (top to bottom):\n${texts.join('\n')}`;
}

async function fromFigma(link, token) {
  if (!token) {
    throw new Error('Figma needs an access token. Paste one in the form (Figma: Settings > Security > Personal access tokens, read access), or add FIGMA_ACCESS_TOKEN (or figma_key) to the server\'s .env. Or export the design as a PNG and upload that instead.');
  }
  const url = new URL(link);
  const key = link.match(FIGMA_LINK)[3];
  const nodeParam = (url.searchParams.get('node-id') || '').replace(/-/g, ':');
  let frames = [];
  if (nodeParam) {
    const data = await figma(`/files/${key}/nodes?ids=${encodeURIComponent(nodeParam)}`, token);
    frames = Object.values(data.nodes || {}).map((n) => n.document).filter(Boolean);
  } else {
    const file = await figma(`/files/${key}?depth=2`, token);
    const ids = (file.document?.children || []).flatMap((page) => (page.children || []).filter((n) => ['FRAME', 'COMPONENT', 'SECTION'].includes(n.type)))
      .filter((n) => (n.absoluteBoundingBox?.width || 0) >= 600).slice(0, MAX_FRAMES).map((n) => n.id);
    if (!ids.length) throw new Error('No full-size frames (width 600px or more) were found in that Figma file. Link to a specific frame instead.');
    const data = await figma(`/files/${key}/nodes?ids=${encodeURIComponent(ids.join(','))}`, token);
    frames = ids.map((id) => data.nodes?.[id]?.document).filter(Boolean);
  }
  frames = frames.slice(0, MAX_FRAMES);
  const rendered = await figma(`/images/${key}?ids=${encodeURIComponent(frames.map((f) => f.id).join(','))}&format=png&scale=1`, token);
  const images = [];
  for (const f of frames) {
    const imgUrl = rendered.images?.[f.id];
    if (!imgUrl) continue;
    try {
      const { buffer, type } = await safeFetch(imgUrl, { maxBytes: 12 * 1024 * 1024 });
      if (IMAGE_MIME.test(type)) images.push({ dataUrl: toDataUrl(buffer, type), label: f.name });
    } catch { /* one frame failing does not stop the others */ }
  }
  if (!images.length) throw new Error('Figma did not return pictures of the design. Try a link to one frame.');
  return { images, notes: facts(frames), source: 'Figma' };
}

// ── any other link, or an upload ─────────────────────────────────────────────

async function fromLink(link) {
  const first = await safeFetch(link, { accept: 'image/*,text/html;q=0.8' });
  if (IMAGE_MIME.test(first.type)) return { images: [{ dataUrl: toDataUrl(first.buffer, first.type), label: 'design' }], notes: '', source: 'image link' };
  if (/html/.test(first.type)) {
    const html = first.buffer.toString('utf8');
    const og = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/i)
      || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i);
    if (og) {
      const img = await safeFetch(new URL(og[1], link).href, { accept: 'image/*' });
      if (IMAGE_MIME.test(img.type)) return { images: [{ dataUrl: toDataUrl(img.buffer, img.type), label: 'design preview' }], notes: 'Only a preview picture of the design was available, so details may be approximate.', source: 'page preview' };
    }
  }
  throw new Error('Could not find a design picture at that link. Use a Figma link, a direct image link, or upload an exported image.');
}

export async function loadDesignReference({ link = '', image = '', token = '' } = {}) {
  const imageData = String(image || '');
  if (imageData) {
    const m = imageData.match(/^data:(image\/(?:png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) throw new Error('The design image must be a PNG, JPG or WebP file.');
    if (Buffer.byteLength(m[2], 'base64') > MAX_IMAGE) throw new Error('The design image is too large (limit 6 MB).');
    return { images: [{ dataUrl: imageData, label: 'uploaded design' }], notes: '', source: 'upload' };
  }
  const url = String(link || '').trim();
  if (!url) return null;
  if (FIGMA_LINK.test(url)) return fromFigma(url, figmaToken(token));
  if (/figma\.com/i.test(url)) throw new Error('That Figma link type is not supported. Use a link to a design file or frame (figma.com/design/…).');
  return fromLink(url);
}
