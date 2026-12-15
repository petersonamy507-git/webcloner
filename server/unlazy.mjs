/**
 * Lazy-loading pages keep a spinner or blank placeholder in src and the real picture in data-src.
 * A script on the live site swaps them as you scroll. A saved copy has to carry the real picture,
 * or the spinner stays forever.
 */
import * as cheerio from 'cheerio';

const SRC_ATTRS = ['data-src', 'data-original', 'data-lazy-src', 'data-lazy', 'data-echo', 'data-original-src', 'data-lazyload'];
const SET_ATTRS = ['data-srcset', 'data-lazy-srcset', 'data-original-set'];
const BG_ATTRS = ['data-bg', 'data-background', 'data-bg-src', 'data-background-image'];
const PLACEHOLDER = /^data:image\/(gif|svg)|loading|loader|spinner|placeholder|blank|transparent|lazy|1x1|pixel|grey|gray/i;

const first = (el, attrs, pick) => attrs.map((a) => el.attr(a)).find((v) => v && v.trim() && pick(v.trim()));

export function unlazyHtml(html) {
  if (!/\bdata-(src|original|lazy|echo|srcset|bg|background|lazyload)/i.test(html)) return { html, fixed: 0 };
  const $ = cheerio.load(html, { decodeEntities: false });
  let fixed = 0;
  $('img, source').each((_, node) => {
    const el = $(node);
    const isImg = node.tagName === 'img';
    const real = first(el, SRC_ATTRS, (v) => !v.startsWith('data:'));
    const set = first(el, SET_ATTRS, (v) => !v.startsWith('data:'));
    if (isImg && real) {
      const current = (el.attr('src') || '').trim();
      if (!current || PLACEHOLDER.test(current) || current === '#') { el.attr('src', real.trim()); fixed++; }
    }
    if (set) {
      const current = (el.attr('srcset') || '').trim();
      if (!current || PLACEHOLDER.test(current)) { el.attr('srcset', set.trim()); fixed++; }
    }
    if (!isImg && real && !el.attr('srcset')) { el.attr('srcset', real.trim()); fixed++; }
  });
  $(BG_ATTRS.map((a) => `[${a}]`).join(',')).each((_, node) => {
    const el = $(node);
    const url = first(el, BG_ATTRS, (v) => /\.(png|jpe?g|webp|gif|svg|avif)|^[./\w-]+\//i.test(v) && !v.startsWith('data:'));
    const style = el.attr('style') || '';
    if (!url || /background(-image)?\s*:[^;]*url\(/i.test(style)) return;
    el.attr('style', `${style}${style && !style.trim().endsWith(';') ? ';' : ''}background-image:url('${url.trim().replace(/'/g, '%27')}')`);
    fixed++;
  });
  return { html: fixed ? $.html() : html, fixed };
}
