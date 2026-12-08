/** AI logo creator: several logo options for a brand, saved into the site's images/ folder. */
import fs from 'fs';
import path from 'path';
import { generateImage, aspectRatioFor } from './gemini-image.mjs';
import { originalBox } from './image-fit.mjs';
import { trimLogos } from './logo-trim.mjs';

const attrOf = (tag, name) => (tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i')) || [])[1] || '';

/** Size of the site's current logo (from its image file), so a new logo can match it. */
export function currentLogoBox(siteDir) {
  const pages = ['index.html', ...fs.readdirSync(siteDir).filter((f) => /\.html$/i.test(f) && f !== 'index.html')];
  for (const page of pages) {
    const file = path.join(siteDir, page);
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8');
    for (const tag of html.match(/<img\b[^>]*>/gi) || []) {
      const identity = `${attrOf(tag, 'class')} ${attrOf(tag, 'id')} ${attrOf(tag, 'alt')} ${attrOf(tag, 'src')}`;
      if (!/\blogo\b|logo[-_.]/i.test(identity) || /pay-logo|payment|sprite|favicon|social|flag/i.test(identity)) continue;
      const box = originalBox(siteDir, page, tag, attrOf);
      if (box?.width > 8 && box?.height > 8) return { width: Math.round(box.width), height: Math.round(box.height) };
    }
  }
  return null;
}

const STYLES = {
  modern: 'modern, minimal, clean geometric shapes',
  playful: 'friendly, playful, rounded shapes',
  elegant: 'elegant, premium, refined typography',
  bold: 'bold, strong, high-contrast',
  tech: 'tech, futuristic, sharp lines',
  vintage: 'vintage, badge or emblem style, classic',
};

function buildPrompt({ name, description, style, colors, variant, iconOnly, box }) {
  const styleText = STYLES[style] || STYLES.modern;
  const angles = [
    'a wordmark-led design where the brand name is the hero',
    'a design combining a distinctive symbol with the brand name beside it',
    'a compact emblem / icon mark with the brand name beneath it',
    'an abstract mark inspired by the brand\'s industry',
  ];
  return [
    `Design a professional vector-style logo for a brand named "${name}".`,
    description ? `The business: ${description}.` : '',
    `Style: ${styleText}. Concept: ${angles[variant % angles.length]}.`,
    box ? `IMPORTANT: the drawn artwork itself (not just the canvas) must be about ${(box.width / box.height).toFixed(1)} times as wide as it is tall.` : '',
    box && box.width / box.height < 2.2 ? 'So never set the name on one long line. Put a tall symbol on the left spanning the full height, and the name beside it split over two large lines; or a large symbol with the name below on two lines.' : '',
    colors ? `Use this colour palette: ${colors}.` : 'Choose a tasteful 1-3 colour palette.',
    iconOnly ? 'Icon / symbol only, no text.' : `The text must read exactly "${name}", spelled correctly.`,
    box ? `The canvas is ${aspectRatioFor(box)} (the same shape as the website's current logo, ${box.width}x${box.height}px): lay the logo out to fill that shape with only a small margin.` : '',
    `Flat design, centred on a plain solid white background, ${box ? 'minimal' : 'generous'} padding, no mockup, no shadows, no 3D, no watermark, one logo only.`,
  ].filter(Boolean).join(' ');
}

export async function generateLogos(siteDir, {
  name = '', description = '', style = 'modern', colors = '', count = 3, iconOnly = false, matchCurrent = true,
} = {}) {
  const brand = String(name).trim().slice(0, 60);
  if (!brand) throw new Error('Enter the brand name for the logo.');
  const n = Math.min(Math.max(Number(count) || 3, 1), 4);
  const dir = path.join(siteDir, 'images');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = Date.now();
  const box = matchCurrent ? currentLogoBox(siteDir) : null;

  const results = await Promise.allSettled(Array.from({ length: n }, async (_, i) => {
    const img = await generateImage(
      buildPrompt({ name: brand, description: String(description).slice(0, 300), style, colors: String(colors).slice(0, 100), variant: i, iconOnly, box }),
      { size: box || '1024x1024' },
    );
    const rel = `images/logo-ai-${stamp}-${i + 1}${img.ext || '.png'}`;
    fs.writeFileSync(path.join(siteDir, rel), img.buffer);
    return rel;
  }));

  const logos = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!logos.length) {
    const reason = results.find((r) => r.status === 'rejected')?.reason;
    throw new Error(reason?.message || 'Could not generate a logo. Try again.');
  }
  return { success: true, logos: await trimLogos(siteDir, logos), matchedSize: box };
}
