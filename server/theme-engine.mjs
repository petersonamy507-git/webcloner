/**
 * Site-wide recolouring. A site uses many shades of its theme colours (hover, borders,
 * gradients, rgba, inline styles), so colours are matched by hue and lightness instead of
 * exact value, and each new colour keeps the shade the old one had. Only colour values
 * are rewritten: image URLs, layout and animations are never touched.
 */
import postcss from 'postcss';

export const THEME_REQUEST = /\b(theme|colou?r (scheme|palette)|palette)\b|\b(entire|whole|full)\s+(web)?site\b[\s\S]*\bcolou?r|\bcolou?r[\s\S]*\b(entire|whole|full)\s+(web)?site\b/i;

/** Earlier AI theme edits force their colours with !important and would block every later theme. */
export function dropOldThemeEdits(css) {
  return css.split(/(?=\/\* AI (?:edit|section) )/).filter((block) => {
    const note = /^\/\* AI edit [^ ]+ ([\s\S]*?)\*\//.exec(block)?.[1];
    return !(note && THEME_REQUEST.test(note));
  }).join('');
}

const TOKEN = /url\(\s*(?:"[^"]*"|'[^']*'|[^)]*)\)|#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])|rgba?\([^()]*\)|(?<![\w-])(?:white|black)(?![\w-])/gi;

function parseColor(token) {
  const t = token.toLowerCase();
  if (t === 'white' || t === 'black') return { rgb: t === 'white' ? [255, 255, 255] : [0, 0, 0], a: 1 };
  if (t[0] === '#') {
    let h = t.slice(1);
    if (h.length < 6) h = [...h].map((c) => c + c).join('');
    return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)), a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
  }
  const parts = t.slice(t.indexOf('(') + 1, -1).split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.slice(0, 3).some((p) => Number.isNaN(parseFloat(p)) || p.includes('var'))) return null;
  const a = parts[3] === undefined ? 1 : parseFloat(parts[3]) / (parts[3].endsWith('%') ? 100 : 1);
  return { rgb: parts.slice(0, 3).map((p) => Math.round(parseFloat(p) * (p.endsWith('%') ? 2.55 : 1))), a: Number.isNaN(a) ? 1 : a };
}

const toHex = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

function hsl([r, g, b]) {
  const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255, l = (max + min) / 2, d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const h = (max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4) * 60;
  return { h, s: d / (1 - Math.abs(2 * l - 1)), l };
}

const luminance = (rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
export const readableOn = (bg) => (contrast(WHITE, bg) >= contrast([17, 17, 17], bg) ? WHITE : [17, 17, 17]);
const isBrand = (c) => c.s >= 0.35 && c.l > 0.1 && c.l < 0.92;
const hueGap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** Build the colour mapper from the colours the site has now (base) and the chosen ones. */
export function createRecolor(base, next) {
  const roles = {};
  for (const key of ['primary', 'secondary', 'accent', 'background', 'text']) {
    const from = parseColor(base[key] || next[key]).rgb;
    const to = parseColor(next[key]).rgb;
    roles[key] = { from, to, fromHsl: hsl(from), changed: toHex(from) !== toHex(to) };
  }
  const { background, text, primary } = roles;
  const darkPage = hsl(background.to).l < 0.4;

  function brandColor(rgb, c) {
    let best = null;
    for (const key of ['primary', 'accent', 'secondary']) {
      const role = roles[key];
      if (!isBrand(role.fromHsl)) continue;
      const gap = hueGap(c.h, role.fromHsl.h);
      if (gap <= 22 && (!best || gap < best.gap)) best = { key, role, gap };
    }
    if (!best) return null;
    // A variant of the primary hue (e.g. a yellow beside an orange) follows the primary.
    let { role } = best;
    if (!role.changed && primary.changed && hueGap(role.fromHsl.h, primary.fromHsl.h) <= 30) role = primary;
    if (!role.changed) return null;
    const delta = c.l - role.fromHsl.l;
    return delta >= 0
      ? mix(role.to, WHITE, Math.min(1, delta / Math.max(0.01, 1 - role.fromHsl.l)))
      : mix(role.to, BLACK, Math.min(1, -delta / Math.max(0.01, role.fromHsl.l)));
  }

  /** kind: 'bg' | 'text' | 'border'. Returns the new rgb, or null to keep the colour. */
  return function recolor(rgb, kind) {
    const c = hsl(rgb);
    if (isBrand(c)) {
      const out = brandColor(rgb, c);
      return out && kind === 'text' && darkPage && contrast(out, background.to) < 3 ? mix(out, WHITE, 0.55) : out;
    }
    if (kind === 'bg' && background.changed && Math.abs(c.l - background.fromHsl.l) <= 0.13) {
      const depth = Math.abs(1 - c.l);
      return darkPage ? mix(background.to, WHITE, 0.03 + depth) : mix(background.to, BLACK, depth * 0.8);
    }
    if (kind === 'text' && (text.changed || background.changed) && Math.abs(c.l - text.fromHsl.l) <= 0.3 && c.s < 0.35) {
      if (text.changed && contrast(text.to, background.to) >= 3) return text.to;
      if (background.changed && contrast(rgb, background.to) < 4.5) return darkPage ? [238, 238, 238] : [34, 34, 34];
      return null;
    }
    if (kind === 'border' && background.changed && darkPage && c.l > 0.75) return mix(background.to, WHITE, 0.22);
    return null;
  };
}

const kindOf = (prop) => (/^(color|fill|-webkit-text-fill-color|caret-color)$/i.test(prop) ? 'text'
  : /^(background|--.*(bg|background))/i.test(prop) ? 'bg'
    : /^(border|outline|column-rule)/i.test(prop) ? 'border'
      : /^--.*(color|text)/i.test(prop) ? 'text' : /^(--|box-shadow|text-shadow|stroke|text-decoration)/i.test(prop) ? 'other' : null);

function recolorValue(value, kind, recolor, stats) {
  return value.replace(TOKEN, (token) => {
    if (/^url/i.test(token)) return token;
    const color = parseColor(token);
    if (!color) return token;
    const out = recolor(color.rgb, kind);
    if (!out || toHex(out) === toHex(color.rgb)) return token;
    stats.count += 1;
    return color.a < 1 ? `rgba(${out.map(Math.round).join(', ')}, ${+color.a.toFixed(3)})` : toHex(out);
  });
}

function recolorRoot(root, recolor, stats) {
  root.walkRules((rule) => {
    let newBg = null;
    let textDecl = null;
    rule.each((decl) => {
      if (decl.type !== 'decl') return;
      const kind = kindOf(decl.prop);
      if (!kind) return;
      const next = recolorValue(decl.value, kind, recolor, stats);
      if (decl.prop === 'color') textDecl = decl;
      if (next === decl.value) return;
      decl.value = next;
      if (/^background(-color)?$/.test(decl.prop)) newBg = next.match(/^(#[0-9a-f]{6})/i)?.[1] || null;
    });
    // Keep text readable on a recoloured background.
    if (!newBg) return;
    const bg = parseColor(newBg).rgb;
    const fg = textDecl && parseColor((textDecl.value.match(TOKEN) || [''])[0] || 'x');
    if (fg && contrast(fg.rgb, bg) < 3) textDecl.value = toHex(readableOn(bg)) + (/!important/.test(textDecl.value) ? ' !important' : '');
  });
}

export function recolorCss(css, recolor, stats) {
  let root;
  try { root = postcss.parse(css); } catch { return css; }
  const before = stats.count;
  recolorRoot(root, recolor, stats);
  return stats.count === before ? css : root.toString();
}

/** <style> blocks and style="" attributes of a page. */
export function recolorHtml(html, recolor, stats) {
  return html
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (all, open, css, close) => open + recolorCss(css, recolor, stats) + close)
    .replace(/(\sstyle\s*=\s*")([^"]*)(")/gi, (all, open, style, close) => open + style
      .replace(/(^|;)(\s*)([-\w]+)(\s*:)((?:&[#\w]+;|[^;])*)/g, (m, sep, space, prop, colon, value) => {
        const kind = kindOf(prop);
        return kind ? `${sep}${space}${prop}${colon}${recolorValue(value, kind, recolor, stats)}` : m;
      }) + close);
}

/**
 * The parts people expect a theme to change even when the original design leaves them
 * white or black: header and footer (secondary), submit buttons (primary), page (background).
 */
export function themeOverrideCss(original, theme) {
  const changed = (key) => original?.[key] && theme[key] && original[key].toLowerCase() !== theme[key].toLowerCase();
  const on = (hex) => toHex(readableOn(parseColor(hex).rgb));
  const lines = ['/* Site theme: header, footer, buttons and page. Rewritten on every theme change. */'];
  const logoBacking = 'header .navbar-brand img, header .site-logo img { background-color: #ffffff; padding: 6px 10px; border-radius: 8px; }';
  if (changed('background')) lines.push(`body { background-color: ${theme.background} !important; }`);
  if (changed('background') && !changed('secondary') && on(theme.background) === '#ffffff') lines.push(logoBacking);
  if (changed('secondary')) {
    const areas = ['header', 'footer', '.footer', '.site-footer'];
    const inner = ['header .site-header', 'header .navbar', 'header .header-main', 'header .dropdown-menu', 'footer > div'];
    lines.push(`${[...areas, ...inner].join(', ')} { background-color: ${theme.secondary} !important; }`);
    // A logo drawn for a light header would vanish on a dark one.
    if (on(theme.secondary) === '#ffffff') lines.push(logoBacking);
    lines.push(`${areas.flatMap((a) => ['a', 'p', 'li', 'span', 'strong', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((t) => `${a} ${t}:not(.btn)`)).join(', ')} { color: ${on(theme.secondary)} !important; }`);
  }
  if (changed('primary')) {
    lines.push(`input[type="submit"], button[type="submit"], .btn-primary { background-color: ${theme.primary} !important; background-image: none !important; border-color: ${theme.primary} !important; color: ${on(theme.primary)} !important; }`);
  }
  return `${lines.join('\n')}\n`;
}
