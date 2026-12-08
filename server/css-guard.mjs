/**
 * AI colour changes must never wipe a site's images. `background: #000` also resets
 * background-image, so a plain colour is rewritten to background-color; for colour/theme
 * requests, gradients and "none" that would cover or remove a background image are dropped.
 */
const COLOR = /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([^()]*\)|var\([^()]*\)|(?!none$|inherit$|initial$|unset$|revert$)[a-z]+)$/i;
const ABOUT_IMAGES = /\b(images?|photos?|pictures?|gradient)\b/i;
const ABOUT_COLORS = /\b(theme|colou?rs?|palette)\b/i;

export function keepImages(css, request = '') {
  if (ABOUT_IMAGES.test(request)) return css;
  const themed = ABOUT_COLORS.test(request);
  return String(css || '').replace(/(^|[;{]\s*)(background(?:-image)?)\s*:\s*((?:\([^()]*(?:\([^()]*\)[^()]*)*\)|[^;{}()])+)/gi,
    (all, lead, prop, raw) => {
      const important = /!\s*important/i.test(raw) ? ' !important' : '';
      const value = raw.replace(/!\s*important/i, '').trim();
      if (/url\(/i.test(value)) return all;
      if (prop.toLowerCase() === 'background' && COLOR.test(value)) return `${lead}background-color: ${value}${important}`;
      if (!themed || !/gradient\(|^none$/i.test(value)) return all;
      const color = value.match(/#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([^()]*\)/i)?.[0];
      return color ? `${lead}background-color: ${color}${important}` : lead;
    });
}
