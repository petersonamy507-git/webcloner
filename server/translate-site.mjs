/**
 * "Translate the website into Spanish": every visible string on every page is translated
 * and written back at its exact place in the file, so markup, classes and scripts are untouched.
 */
import fs from 'fs';
import path from 'path';
import { parse } from 'parse5';
import { loadEnvKey, openAiChat } from './openai-generate.mjs';
import { listPages } from './site-utils.mjs';

const LANGUAGES = {
  spanish: 'es', french: 'fr', german: 'de', italian: 'it', portuguese: 'pt', dutch: 'nl', arabic: 'ar', urdu: 'ur',
  hindi: 'hi', chinese: 'zh', japanese: 'ja', korean: 'ko', russian: 'ru', turkish: 'tr', english: 'en', polish: 'pl',
  swedish: 'sv', greek: 'el', bengali: 'bn', persian: 'fa',
};
const SKIP_TAGS = new Set(['script', 'style', 'noscript', 'code', 'pre', 'template']);
const ATTRS = new Set(['alt', 'title', 'placeholder', 'aria-label']);

/** The target language when the request is a translation, otherwise null. */
export function translationTarget(prompt) {
  const names = Object.keys(LANGUAGES).join('|');
  const text = String(prompt || '').toLowerCase();
  const asked = new RegExp(`\\btranslat\\w*\\b[\\s\\S]*?\\b(${names})\\b`).exec(text)
    || new RegExp(`\\b(?:convert|change|make|switch|rewrite)\\b[^.]*\\b(?:site|website|page|content|text|language|everything)\\b[^.]*\\b(?:to|into|in)\\s+(${names})\\b`).exec(text);
  return asked ? { name: asked[1][0].toUpperCase() + asked[1].slice(1), code: LANGUAGES[asked[1]] } : null;
}

const decode = (s) => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos|nbsp|copy|reg|trade|rsquo|lsquo|rdquo|ldquo|ndash|mdash|hellip);/gi, (all, e) => {
  if (e[0] === '#') return String.fromCodePoint(parseInt(e.slice(/x/i.test(e[1]) ? 2 : 1), /x/i.test(e[1]) ? 16 : 10));
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', trade: '™', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' }[e.toLowerCase()];
});
const encode = (s, attr) => {
  const out = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;');
  return attr ? out.replace(/"/g, '&quot;').replace(/'/g, '&#39;') : out;
};
const worthTranslating = (s) => /\p{L}{2}/u.test(s) && !/^(https?:\/\/|www\.)\S+$|^\S+@\S+\.\w+$/i.test(s);

/** Every translatable span of a file: { start, end, text, attr }. */
export function textSpans(source) {
  // PHP blocks are blanked (same length) so their code is never mistaken for page text.
  const html = source.replace(/<\?[\s\S]*?(\?>|$)/g, (m) => ' '.repeat(m.length));
  const spans = [];
  const add = (start, end, attr) => {
    if (/<\?/.test(source.slice(start, end))) return;
    const raw = html.slice(start, end);
    const lead = raw.length - raw.trimStart().length;
    const body = raw.trim();
    const text = decode(body).replace(/\s+/g, (m) => (m.includes(' ') ? m : ' '));
    if (body && worthTranslating(text)) spans.push({ start: start + lead, end: start + lead + body.length, text, attr });
  };
  const walk = (node) => {
    if (SKIP_TAGS.has(node.nodeName)) return;
    const loc = node.sourceCodeLocation;
    if (node.nodeName === '#text' && loc) add(loc.startOffset, loc.endOffset, false);
    for (const { name, value } of node.attrs || []) {
      const buttonValue = name === 'value' && node.attrs.some((a) => a.name === 'type' && /^(submit|button|reset)$/i.test(a.value));
      const metaText = name === 'content' && node.attrs.some((a) => /^(description|og:title|og:description)$/i.test(a.value));
      const at = loc?.attrs?.[name];
      if (!value || !at || !(ATTRS.has(name) || buttonValue || metaText)) continue;
      const m = /=\s*(["'])/.exec(html.slice(at.startOffset, at.endOffset));
      if (m) add(at.startOffset + m.index + m[0].length, at.endOffset - 1, true);
    }
    (node.childNodes || []).forEach(walk);
  };
  walk(parse(html, { sourceCodeLocationInfo: true }));
  return spans.sort((a, b) => a.start - b.start);
}

async function translateBatch(apiKey, language, strings) {
  const data = await openAiChat(apiKey, {
    json: true,
    maxTokens: 12000,
    messages: [
      { role: 'system', content: `Translate website text into ${language}. You get JSON {"items":[...]}. Return JSON {"items":[...]} with exactly the same number of strings in the same order. Keep brand names, people's names, emails, URLs, phone numbers and prices unchanged. Strings are often fragments of one sentence split by formatting, in order: translate so they still read correctly together.` },
      { role: 'user', content: JSON.stringify({ items: strings }) },
    ],
  });
  const items = JSON.parse((data.choices?.[0]?.message?.content || '{}').replace(/^```(?:json)?\s*|\s*```$/g, '')).items;
  if (!Array.isArray(items) || items.length !== strings.length) throw new Error('The translation came back incomplete.');
  return items.map(String);
}

export async function translateSite(siteDir, language) {
  const apiKey = loadEnvKey();
  if (!apiKey) throw new Error('OPENAI_API_KEY is not set in .env.');
  const files = listPages(siteDir).map((p) => p.file);
  for (const dir of ['views', 'includes']) {
    const full = path.join(siteDir, dir);
    if (fs.existsSync(full)) files.push(...fs.readdirSync(full).filter((n) => n.endsWith('.php')).map((n) => `${dir}/${n}`));
  }
  const pages = files.map((file) => {
    const html = fs.readFileSync(path.join(siteDir, file), 'utf8');
    return { file, html, spans: textSpans(html) };
  });
  const unique = [...new Set(pages.flatMap((p) => p.spans.map((s) => s.text)))];
  const batches = [];
  for (let i = 0; i < unique.length; i += 50) batches.push(unique.slice(i, i + 50));

  const done = new Map();
  let next = 0;
  // All batches finish before anything is written: the site is never left half translated.
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (next < batches.length) {
      const batch = batches[next++];
      let out;
      try { out = await translateBatch(apiKey, language.name, batch); }
      catch { out = await translateBatch(apiKey, language.name, batch); }
      batch.forEach((text, i) => done.set(text, out[i]));
    }
  }));

  const filesChanged = [];
  for (const { file, html, spans } of pages) {
    let out = '';
    let at = 0;
    for (const span of spans) {
      out += html.slice(at, span.start) + encode(done.get(span.text) ?? span.text, span.attr);
      at = span.end;
    }
    out = (out + html.slice(at)).replace(/(<html\b[^>]*?\blang\s*=\s*["'])[^"']*/i, `$1${language.code}`);
    if (out === html) continue;
    fs.writeFileSync(path.join(siteDir, file), out);
    filesChanged.push(file);
  }
  return {
    success: true,
    changed: filesChanged.length > 0,
    summary: `Translated ${unique.length} pieces of text into ${language.name} on ${filesChanged.length} file(s). Text inside images stays as it was.`,
    filesChanged,
    assetsUsed: [],
  };
}
