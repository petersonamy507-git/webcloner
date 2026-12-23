/**
 * AI Website Builder: a short description in, a complete multi-page website out.
 * The AI writes the plan and the words (JSON); this file turns them into clean, responsive HTML and CSS,
 * so the result is always valid, editable in the editor, and safe (every string is escaped).
 * Pictures are created with Gemini; if that is not available the site uses colour and gradient art instead.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateImage, loadGeminiKey } from './gemini-image.mjs';
import { loadEnvKey, openAiChat } from './openai-generate.mjs';
import { reportProgress } from './progress.mjs';
import { attachLeadPhpToSite } from './php-restructure.mjs';
import { loadDesignReference } from './design-reference.mjs';
import * as cheerio from 'cheerio';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLONED_DIR = path.join(__dirname, '..', 'cloned');

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const text = (t, max = 400) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const slugOf = (s, fallback) => (String(s || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || fallback);
const hex = (c, fallback) => (/^#[0-9a-f]{6}$/i.test(String(c || '').trim()) ? c.trim() : fallback);
const FONTS = {
  sans: "'Inter','Segoe UI',system-ui,-apple-system,Roboto,Helvetica,Arial,sans-serif",
  serif: "Georgia,'Times New Roman',Times,serif",
  rounded: "'Trebuchet MS','Segoe UI',system-ui,sans-serif",
};

function planPrompt(description, mode) {
  return `You are a senior web designer and copywriter. Plan a real, professional website for this business, then write all of its content.

BUSINESS / REQUEST:
${description}

Return JSON only:
{
  "brand": { "name": "...", "tagline": "..." },
  "theme": { "primary": "#rrggbb", "accent": "#rrggbb", "dark": "#rrggbb", "light": "#rrggbb", "font": "sans" | "serif" | "rounded" },
  "pages": [ { "slug": "index", "title": "Home", "description": "meta description", "sections": [ ... ] } ]
}

${mode === 'landing'
    ? 'Build ONE landing page: slug "index" only, with 7-9 sections.'
    : 'Build 4 pages: "index" (Home, 6-8 sections), "about" (About, 3-5 sections), "services" (Services, 3-5 sections) and "contact" (Contact, 2-3 sections).'}

Section types (use only these; every text is plain text, no HTML):
- { "type": "hero", "heading": "...", "sub": "...", "cta": { "label": "...", "href": "contact" }, "cta2": { "label": "...", "href": "services" } (optional), "imagePrompt": "detailed photo description, no text in the image" }
- { "type": "features", "heading": "...", "intro": "...", "items": [ { "icon": "one emoji", "title": "...", "text": "..." } ] }   (3 or 6 items)
- { "type": "split", "heading": "...", "paragraphs": ["..."], "bullets": ["..."] (optional), "imagePrompt": "..." (optional), "reverse": false }
- { "type": "steps", "heading": "...", "items": [ { "title": "...", "text": "..." } ] }   (3-4 items)
- { "type": "stats", "items": [ { "value": "500+", "label": "..." } ] }   (3-4 items)
- { "type": "testimonials", "heading": "...", "items": [ { "quote": "...", "name": "...", "role": "..." } ] }   (3 items)
- { "type": "pricing", "heading": "...", "items": [ { "name": "...", "price": "...", "features": ["..."], "highlight": false, "cta": "..." } ] }   (3 items)
- { "type": "faq", "heading": "...", "items": [ { "q": "...", "a": "..." } ] }   (4-5 items)
- { "type": "cta", "heading": "...", "text": "...", "button": { "label": "...", "href": "contact" } }
- { "type": "contact", "heading": "...", "text": "...", "email": "...", "phone": "...", "address": "..." }   (the form is added for you)

Rules:
- Write in the language of the request. Specific, persuasive, believable copy for THIS business: no lorem ipsum, no "your company here". Invent plausible details (services, numbers, names) but no real brand names, no fake awards or certifications.
- "href" of buttons is a page slug ("contact", "services", "about", "index") or "#" + section id is not allowed; use slugs only.
- Pick a palette that fits the industry and has strong contrast: "dark" is a very dark shade for headers/footers, "light" a very light background tint, "primary" for buttons, "accent" for highlights.
- At most 3 sections in the whole site have an "imagePrompt".`;
}

async function askPlan(apiKey, description, mode) {
  const data = await openAiChat(apiKey, {
    messages: [{ role: 'user', content: planPrompt(description, mode) }],
    maxTokens: 9000, json: true,
  });
  const raw = data.choices?.[0]?.message?.content || '{}';
  try { return JSON.parse(raw); } catch { throw new Error('The AI returned an unreadable plan. Try again.'); }
}

// ── rendering ────────────────────────────────────────────────────────────────

function hrefFor(href, pages) {
  const slug = slugOf(href, '');
  const hit = pages.find((p) => p.slug === slug);
  if (hit) return hit.slug === 'index' ? 'index.html' : `${hit.slug}.html`;
  if (/^(mailto:|tel:)/i.test(href || '')) return esc(href);
  return pages.length > 1 ? 'contact.html' : '#contact';
}

function renderSection(sec, ctx, i) {
  const { pages, images, id } = ctx;
  const img = (key) => (images.get(key) ? `<img src="${esc(images.get(key))}" alt="${esc(text(ctx.imgAlt.get(key), 140))}" loading="lazy" />` : '');
  const heading = (h, intro) => `<div class="section-head">${h ? `<h2>${esc(text(h, 140))}</h2>` : ''}${intro ? `<p>${esc(text(intro, 300))}</p>` : ''}</div>`;
  const btn = (b, cls = 'btn') => (b?.label ? `<a class="${cls}" href="${hrefFor(b.href, pages)}">${esc(text(b.label, 50))}</a>` : '');
  const items = (a, n = 8) => (Array.isArray(a) ? a.slice(0, n) : []);
  const key = `${ctx.slug}:${i}`;
  switch (sec?.type) {
    case 'hero':
      return `<section class="hero${images.get(key) ? ' has-image' : ''}" id="${id('hero')}">
  <div class="container hero-grid">
    <div class="hero-copy"><h1>${esc(text(sec.heading, 160))}</h1><p class="lead">${esc(text(sec.sub, 320))}</p>
    <div class="actions">${btn(sec.cta)}${btn(sec.cta2, 'btn btn-outline')}</div></div>
    ${img(key) ? `<div class="hero-media">${img(key)}</div>` : ''}
  </div>
</section>`;
    case 'features':
      return `<section class="section" id="${id('features')}"><div class="container">${heading(sec.heading, sec.intro)}
  <div class="grid grid-3">${items(sec.items, 6).map((f) => `<article class="card"><div class="icon" aria-hidden="true">${esc(text(f.icon, 4) || '★')}</div><h3>${esc(text(f.title, 80))}</h3><p>${esc(text(f.text, 260))}</p></article>`).join('')}</div></div></section>`;
    case 'split':
      return `<section class="section alt" id="${id('about')}"><div class="container split${sec.reverse ? ' reverse' : ''}">
  <div class="split-copy">${heading(sec.heading)}${items(sec.paragraphs, 4).map((p) => `<p>${esc(text(p, 600))}</p>`).join('')}
  ${Array.isArray(sec.bullets) && sec.bullets.length ? `<ul class="ticks">${items(sec.bullets, 6).map((b) => `<li>${esc(text(b, 140))}</li>`).join('')}</ul>` : ''}</div>
  ${img(key) ? `<div class="split-media">${img(key)}</div>` : ''}
</div></section>`;
    case 'steps':
      return `<section class="section" id="${id('steps')}"><div class="container">${heading(sec.heading)}
  <ol class="steps">${items(sec.items, 4).map((s) => `<li><h3>${esc(text(s.title, 80))}</h3><p>${esc(text(s.text, 240))}</p></li>`).join('')}</ol></div></section>`;
    case 'stats':
      return `<section class="stats" id="${id('stats')}"><div class="container grid grid-4">${items(sec.items, 4).map((s) => `<div><strong>${esc(text(s.value, 14))}</strong><span>${esc(text(s.label, 60))}</span></div>`).join('')}</div></section>`;
    case 'testimonials':
      return `<section class="section alt" id="${id('testimonials')}"><div class="container">${heading(sec.heading)}
  <div class="grid grid-3">${items(sec.items, 3).map((t) => `<figure class="card quote"><blockquote>“${esc(text(t.quote, 320))}”</blockquote><figcaption><strong>${esc(text(t.name, 60))}</strong><span>${esc(text(t.role, 80))}</span></figcaption></figure>`).join('')}</div></div></section>`;
    case 'pricing':
      return `<section class="section" id="${id('pricing')}"><div class="container">${heading(sec.heading)}
  <div class="grid grid-3">${items(sec.items, 3).map((p) => `<article class="card price${p.highlight ? ' featured' : ''}"><h3>${esc(text(p.name, 50))}</h3><div class="amount">${esc(text(p.price, 30))}</div>
  <ul class="ticks">${items(p.features, 7).map((f) => `<li>${esc(text(f, 100))}</li>`).join('')}</ul>
  <a class="btn" href="${hrefFor('contact', pages)}">${esc(text(p.cta || 'Get started', 40))}</a></article>`).join('')}</div></div></section>`;
    case 'faq':
      return `<section class="section alt" id="${id('faq')}"><div class="container narrow">${heading(sec.heading)}
  ${items(sec.items, 6).map((f) => `<details class="faq"><summary>${esc(text(f.q, 160))}</summary><p>${esc(text(f.a, 500))}</p></details>`).join('')}</div></section>`;
    case 'cta':
      return `<section class="cta" id="${id('cta')}"><div class="container"><h2>${esc(text(sec.heading, 140))}</h2><p>${esc(text(sec.text, 260))}</p>${btn(sec.button, 'btn btn-light')}</div></section>`;
    case 'contact':
      return `<section class="section" id="contact"><div class="container split">
  <div class="split-copy">${heading(sec.heading, sec.text)}
  <ul class="contact-list">${sec.email ? `<li><strong>Email</strong> <a href="mailto:${esc(text(sec.email, 80))}">${esc(text(sec.email, 80))}</a></li>` : ''}${sec.phone ? `<li><strong>Phone</strong> <a href="tel:${esc(String(sec.phone).replace(/[^+\d]/g, ''))}">${esc(text(sec.phone, 40))}</a></li>` : ''}${sec.address ? `<li><strong>Address</strong> ${esc(text(sec.address, 160))}</li>` : ''}</ul></div>
  <form class="card form" action="/leads/" method="post">
    <label>Name<input type="text" name="name" required /></label>
    <label>Email<input type="email" name="email" required /></label>
    <label>Phone<input type="tel" name="phone" /></label>
    <label>Message<textarea name="message" rows="4" required></textarea></label>
    <button class="btn" type="submit">Send message</button>
  </form>
</div></section>`;
    default:
      return '';
  }
}

function css(theme) {
  const p = hex(theme?.primary, '#2563eb');
  const a = hex(theme?.accent, '#f59e0b');
  const d = hex(theme?.dark, '#0f172a');
  const l = hex(theme?.light, '#f8fafc');
  const font = FONTS[theme?.font] || FONTS.sans;
  return `:root{--primary:${p};--accent:${a};--dark:${d};--light:${l};--text:#1e293b;--muted:#64748b;--radius:14px;--font:${font}}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;font-family:var(--font);color:var(--text);line-height:1.65;background:#fff}
img{max-width:100%;height:auto;display:block}a{color:var(--primary)}
.container{width:min(1140px,92%);margin:0 auto}.narrow{width:min(820px,92%)}
.site-header{background:var(--dark);color:#fff;position:sticky;top:0;z-index:50}
.site-header .container{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 0;flex-wrap:wrap}
.brand{font-weight:800;font-size:1.35rem;color:#fff;text-decoration:none;letter-spacing:.2px}
.site-nav{display:flex;gap:6px;flex-wrap:wrap}.site-nav a{color:#e2e8f0;text-decoration:none;padding:8px 14px;border-radius:999px;font-weight:600;font-size:.95rem}
.site-nav a:hover,.site-nav a.active{background:rgba(255,255,255,.14);color:#fff}
.btn{display:inline-block;background:var(--primary);color:#fff;text-decoration:none;font-weight:700;padding:13px 26px;border-radius:999px;border:2px solid var(--primary);cursor:pointer;font:inherit;font-weight:700;transition:transform .15s,box-shadow .15s}
.btn:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(0,0,0,.18)}
.btn-outline{background:transparent;color:var(--primary)}.btn-light{background:#fff;color:var(--dark);border-color:#fff}
.hero{background:linear-gradient(135deg,var(--dark),color-mix(in srgb,var(--primary) 70%,var(--dark)));color:#fff;padding:96px 0}
.hero-grid{display:grid;grid-template-columns:1.1fr .9fr;gap:48px;align-items:center}.hero:not(.has-image) .hero-grid{grid-template-columns:1fr;max-width:820px}
.hero h1{font-size:clamp(2.2rem,5vw,3.6rem);line-height:1.1;margin:0 0 18px}.lead{font-size:1.2rem;opacity:.92;margin:0 0 28px}
.hero .btn-outline{color:#fff;border-color:#fff}.actions{display:flex;gap:14px;flex-wrap:wrap}
.hero-media img,.split-media img{border-radius:var(--radius);box-shadow:0 24px 60px rgba(0,0,0,.28);width:100%;object-fit:cover}
.section{padding:84px 0}.section.alt{background:var(--light)}
.section-head{text-align:center;max-width:720px;margin:0 auto 44px}.split-copy .section-head{text-align:left;margin:0 0 20px}
h2{font-size:clamp(1.7rem,3.4vw,2.5rem);line-height:1.2;margin:0 0 12px;color:var(--dark)}h3{margin:0 0 8px;color:var(--dark)}
.grid{display:grid;gap:24px}.grid-3{grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}.grid-4{grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:var(--radius);padding:28px;box-shadow:0 8px 24px rgba(15,23,42,.06)}
.icon{width:54px;height:54px;border-radius:14px;background:color-mix(in srgb,var(--primary) 14%,#fff);display:grid;place-items:center;font-size:1.6rem;margin-bottom:16px}
.split{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center}.split.reverse .split-media{order:-1}
.ticks{list-style:none;padding:0;margin:18px 0 0}.ticks li{padding-left:30px;position:relative;margin:10px 0}
.ticks li:before{content:"✓";position:absolute;left:0;color:#fff;background:var(--primary);width:20px;height:20px;border-radius:50%;font-size:.75rem;display:grid;place-items:center;top:4px}
.steps{list-style:none;counter-reset:s;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:24px;padding:0;margin:0}
.steps li{counter-increment:s;background:#fff;border:1px solid #e2e8f0;border-radius:var(--radius);padding:28px}
.steps li:before{content:counter(s);display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:var(--accent);color:var(--dark);font-weight:800;margin-bottom:14px}
.stats{background:var(--dark);color:#fff;padding:56px 0;text-align:center}.stats strong{display:block;font-size:2.6rem;color:var(--accent)}.stats span{opacity:.85}
.quote blockquote{margin:0 0 18px;font-size:1.05rem}.quote figcaption span{display:block;color:var(--muted);font-size:.9rem}
.price .amount{font-size:2.4rem;font-weight:800;color:var(--dark);margin:6px 0}.price.featured{border-color:var(--primary);box-shadow:0 18px 44px color-mix(in srgb,var(--primary) 28%,transparent);transform:translateY(-6px)}
.faq{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:16px 22px;margin-bottom:12px}.faq summary{cursor:pointer;font-weight:700;color:var(--dark)}.faq p{margin:12px 0 0;color:var(--muted)}
.cta{background:linear-gradient(135deg,var(--primary),var(--dark));color:#fff;text-align:center;padding:80px 0}.cta h2{color:#fff}.cta p{max-width:620px;margin:0 auto 26px;opacity:.92}
.contact-list{list-style:none;padding:0;margin:18px 0}.contact-list li{margin:8px 0}.contact-list strong{display:inline-block;min-width:70px}
.form{display:grid;gap:14px}.form label{display:grid;gap:6px;font-weight:600;font-size:.92rem}
.form input,.form textarea{font:inherit;padding:12px 14px;border:1px solid #cbd5e1;border-radius:10px;width:100%}.form input:focus,.form textarea:focus{outline:2px solid var(--primary);border-color:transparent}
.site-footer{background:var(--dark);color:#cbd5e1;padding:56px 0 28px}.footer-grid{display:flex;justify-content:space-between;gap:32px;flex-wrap:wrap}
.site-footer a{color:#e2e8f0;text-decoration:none}.site-footer a:hover{color:#fff}.site-footer .brand{display:block;margin-bottom:8px}
.footer-links{display:flex;gap:18px;flex-wrap:wrap}.copy{border-top:1px solid rgba(255,255,255,.12);margin-top:32px;padding-top:20px;font-size:.88rem;opacity:.8}
@media(max-width:860px){.hero-grid,.split{grid-template-columns:1fr}.split.reverse .split-media{order:0}.section{padding:60px 0}.hero{padding:64px 0}.site-nav{width:100%}.price.featured{transform:none}}
`;
}

function pageHtml(plan, page, pages, images, imgAlt) {
  const brand = text(plan.brand?.name, 60) || 'My Business';
  const used = new Set();
  const id = (base) => { let n = base; let k = 1; while (used.has(n)) { k += 1; n = `${base}-${k}`; } used.add(n); return n; };
  const ctx = { pages, images, imgAlt, slug: page.slug, id };
  const body = (page.sections || []).map((s, i) => renderSection(s, ctx, i)).filter(Boolean).join('\n');
  const nav = pages.map((p) => `<a href="${p.slug === 'index' ? 'index.html' : `${p.slug}.html`}"${p.slug === page.slug ? ' class="active"' : ''}>${esc(text(p.title, 24))}</a>`).join('');
  const footLinks = pages.map((p) => `<a href="${p.slug === 'index' ? 'index.html' : `${p.slug}.html`}">${esc(text(p.title, 24))}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="${esc(plan.lang || 'en')}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(text(page.title, 60))} | ${esc(brand)}</title>
<meta name="description" content="${esc(text(page.description || plan.brand?.tagline, 160))}" />
<link rel="stylesheet" href="assets/css/site.css" />
</head>
<body>
<header class="site-header"><div class="container"><a class="brand" href="index.html">${esc(brand)}</a><nav class="site-nav">${nav}</nav></div></header>
<main>
${body}
</main>
<footer class="site-footer"><div class="container"><div class="footer-grid"><div><a class="brand" href="index.html">${esc(brand)}</a><span>${esc(text(plan.brand?.tagline, 140))}</span></div><nav class="footer-links">${footLinks}</nav></div>
<div class="copy">© ${new Date().getFullYear()} ${esc(brand)}. All rights reserved.</div></div></footer>
</body>
</html>
`;
}


// ── building from a design (Figma link, image link or uploaded image) ─────────

const PLACEHOLDER = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2e8f0"/><stop offset="1" stop-color="#cbd5e1"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/></svg>')}`;
const SLUG_OK = /^[a-z0-9-]{1,30}$/;

function designPrompt(description, reference) {
  return `You are a senior front-end developer. Rebuild the attached DESIGN as a real, responsive website that looks as close to it as possible.

${description ? `EXTRA INSTRUCTIONS FROM THE USER:\n${description}\n\n` : ''}${reference.notes ? `FACTS READ FROM THE DESIGN FILE (exact values: use them):\n${reference.notes}\n\n` : ''}Return JSON only:
{
  "brand": { "name": "..." },
  "fonts": ["Google font names used, if any"],
  "css": "ONE stylesheet for every page",
  "pages": [ { "slug": "index", "title": "Home", "description": "meta description", "html": "everything inside <body>: header, main, footer" } ],
  "images": [ { "prompt": "detailed description of the photo or illustration, no text in it", "size": "1536x1024" | "1024x1024" | "1024x1536" } ]
}

Rules:
- Match the design: the same sections in the same order, layout and proportions, spacing, colours, fonts, corner radius, shadows, button and card styles. Use the exact texts from the design (read them from the pictures and the facts above). Write plausible copy only where the design shows placeholder text.
- Responsive: desktop as designed; it must also work on tablet and phone (media queries, flexible grids, stacked columns, readable nav).
- Use CSS variables for the colours and fonts. Font stacks put the design's font first, then a safe fallback.
- Pictures: write {{image:1}}, {{image:2}}… as the src of <img> (and as url({{image:1}}) in CSS for backgrounds). Describe each in "images" (at most 6, each with a distinct subject matching where it is used). Logos and icons: draw them as small inline <svg> (plain shapes and paths), never as images.
- Links: to other pages use the page slug only ("about", "contact", "index"). Anchors (#id), mailto: and tel: are fine. No other external URLs, no @import, no external fonts or scripts in the code.
- Never use <script>, inline event handlers, iframes, objects or embeds. Forms: action="/leads/" method="post" with named inputs.
- The design shows ${reference.images.length} frame${reference.images.length === 1 ? '' : 's'}. Build a page per distinct page shown (the first is "index"); if only one page is shown, build only that page. Every nav link must lead to a page you build or to an anchor on the same page.`;
}


function freeformPrompt(description, mode) {
  return `You are an award-winning web designer and front-end developer. Design and build a UNIQUE, real, responsive website for the request below. The request is the brief: follow it exactly.

USER REQUEST (highest priority, do exactly what it says):
${description}

Return JSON only:
{
  "brand": { "name": "..." },
  "fonts": ["Google font names used"],
  "css": "ONE stylesheet for every page",
  "pages": [ { "slug": "index", "title": "Home", "description": "meta description", "html": "everything inside <body>: header, main, footer" } ],
  "images": [ { "prompt": "detailed description of the photo or illustration, no text in it", "size": "1536x1024" | "1024x1024" | "1024x1536" } ]
}

Follow the request:
- Every page, section, feature, product, price, text, colour, style, mood and language the user names MUST be in the result, in the order they gave. Do not drop or replace anything they asked for. If they give a name, phone, email, address or exact wording, use it exactly.
- ${mode === 'landing' ? 'Build ONE page: slug "index" only.' : 'Build the pages the user asked for. If they did not name pages, build the pages this kind of site really needs (usually 3 to 5, the first is "index"). Every page has the same header and footer.'}
- Do NOT use a generic template. Choose a layout, section order, visual style and typography that fit THIS business and the mood asked for (for example: editorial and spacious for a law firm, bold and dark for a gym, warm and soft for a bakery, minimal for a studio). Different requests must look clearly different: vary the hero style (split, full-bleed image, centred, left text over colour), grid shapes, card styles, section backgrounds, shapes and spacing.
- Write rich, specific, believable copy for this business in the user's language: no lorem ipsum, no "your company here". Invent plausible details only where the user gave none; no real brand names, no fake awards.
- Keep the code compact: one shared stylesheet (no repeated rules), short class names, no HTML comments, 6 to 9 sections per page.
- Real design quality: a clear visual hierarchy, a deliberate colour palette with strong contrast, generous spacing, consistent buttons and cards, hover states, a sticky or clean header, a complete footer.
- Responsive: it must work on desktop, tablet and phone (media queries, flexible grids, stacked columns, a nav that fits on small screens without JavaScript, for example wrapping links).
- Use CSS variables for colours and fonts. Font stacks put the chosen font first, then a safe fallback.
- Pictures: write {{image:1}}, {{image:2}}… as the src of <img> (and url({{image:1}}) in CSS for backgrounds). Describe each in "images" (at most 6, each a distinct subject that matches where it is used). Logos and icons: draw them as small inline <svg> (plain shapes and paths), never as images or emoji.
- Links: to other pages use the page slug only ("about", "contact", "index"). Anchors (#id), mailto: and tel: are fine. No other external URLs, no @import, no external fonts or scripts in the code.
- Never use <script>, inline event handlers, iframes, objects or embeds. Contact or lead forms: action="/leads/" method="post" with named inputs (name, email, phone, message).
- Every nav link must lead to a page you build or to an anchor on the same page.`;
}

async function askDesign(apiKey, description, reference, mode) {
  const freeform = !reference.images.length;
  const content = [{ type: 'text', text: freeform ? freeformPrompt(description, mode) : designPrompt(description, reference) },
    ...reference.images.map((img) => ({ type: 'image_url', image_url: { url: img.dataUrl, detail: 'high' } }))];
  // The AI call is the slow part: creep the bar forward so it never looks stuck.
  let pct = 20;
  const tick = setInterval(() => { pct = Math.min(pct + 1, 34); reportProgress(pct, freeform ? 'Designing the website' : 'Studying the design'); }, 4000);
  let data;
  try {
    data = await openAiChat(apiKey, { messages: [{ role: 'user', content }], maxTokens: 16000, json: true, temperature: freeform ? 0.9 : undefined, reasoningEffort: 'low' });
  } finally { clearInterval(tick); }
  try { return JSON.parse(data.choices?.[0]?.message?.content || '{}'); } catch { throw new Error('The AI returned an unreadable result. Try again.'); }
}

function cleanCss(raw, pathFor) {
  let css = String(raw || '').slice(0, 120000);
  css = css.replace(/@import[^;]*;?/gi, '').replace(/expression\s*\([^)]*\)/gi, '').replace(/<\/?\w[^>]*>/g, '').replace(/javascript:/gi, '');
  css = css.replace(/\{\{image:(\d+)\}\}/g, (_, n) => pathFor(Number(n)));
  // Only local pictures and inline pictures may be loaded.
  css = css.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (m, q, u) => (/^(images\/|assets\/|data:image\/|#)/i.test(u.trim()) ? m : 'none'));
  return css;
}

function cleanHtml(raw, pages, pathFor) {
  const $ = cheerio.load(`<div id="__root">${String(raw || '').slice(0, 200000)}</div>`, { scriptingEnabled: false }, false);
  $('script,iframe,object,embed,link,meta,style,base,noscript').remove();
  $('*').each((_, el) => {
    for (const name of Object.keys(el.attribs || {})) {
      if (/^on/i.test(name) || /^(srcdoc|formaction)$/i.test(name)) $(el).removeAttr(name);
    }
  });
  $('a[href]').each((_, el) => {
    const href = String($(el).attr('href') || '').trim();
    if (/^(#|mailto:|tel:)/i.test(href)) return;
    const slug = slugOf(href.replace(/\.html?$/i, '').replace(/^\//, ''), '');
    const hit = pages.find((p) => p.slug === slug);
    if (hit) { $(el).attr('href', hit.slug === 'index' ? 'index.html' : `${hit.slug}.html`); return; }
    if (/^https?:\/\//i.test(href)) { $(el).attr('rel', 'noopener noreferrer').attr('target', '_blank'); return; }
    $(el).attr('href', pages.length > 1 ? 'contact.html' : '#');
  });
  $('form').each((_, el) => { $(el).attr('action', '/leads/').attr('method', 'post'); });
  $('img').each((_, el) => {
    const src = String($(el).attr('src') || '');
    const token = src.match(/^\{\{image:(\d+)\}\}$/);
    if (token) $(el).attr('src', pathFor(Number(token[1])));
    else if (!/^(images\/|assets\/|data:image\/)/i.test(src)) $(el).attr('src', PLACEHOLDER);
    $(el).removeAttr('srcset');
    if (!$(el).attr('alt')) $(el).attr('alt', '');
    $(el).attr('loading', 'lazy');
  });
  $('[style]').each((_, el) => {
    $(el).attr('style', cleanCss(`x{${$(el).attr('style')}}`, pathFor).replace(/^x\{|\}$/g, ''));
  });
  return $('#__root').html();
}

async function buildFromDesign({ apiKey, description, reference, folder, siteDir, mode }) {
  reportProgress(20, reference.images.length ? 'Studying the design' : 'Designing the website');
  const plan = await askDesign(apiKey, description, reference, mode);
  const seen = new Set();
  const pages = (Array.isArray(plan.pages) ? plan.pages : []).slice(0, 6)
    .map((p, i) => ({ ...p, slug: i === 0 ? 'index' : slugOf(p.slug, `page-${i + 1}`), title: text(p.title, 40) || (i === 0 ? 'Home' : `Page ${i + 1}`) }))
    .filter((p) => SLUG_OK.test(p.slug) && !seen.has(p.slug) && seen.add(p.slug) && String(p.html || '').trim().length > 80);
  if (!pages.length) throw new Error('The AI could not rebuild that design. Try a clearer image or a link to a single frame.');

  const jobs = (Array.isArray(plan.images) ? plan.images : []).slice(0, 6).map((j, i) => ({ n: i + 1, prompt: `${text(j.prompt, 400)}. Professional, no text, no logos.`, size: ['1536x1024', '1024x1024', '1024x1536'].includes(j.size) ? j.size : '1536x1024' }));
  const files = new Map();
  let imageNote = '';
  if (jobs.length && loadGeminiKey()) {
    reportProgress(45, 'Creating pictures');
    const made = await Promise.allSettled(jobs.map((j) => generateImage(j.prompt, { size: j.size })));
    made.forEach((m, i) => {
      if (m.status !== 'fulfilled') { imageNote = m.reason?.message || 'A picture could not be created.'; return; }
      const rel = `images/ai/design-${jobs[i].n}${m.value.ext || '.png'}`;
      fs.mkdirSync(path.join(siteDir, 'images/ai'), { recursive: true });
      fs.writeFileSync(path.join(siteDir, rel), m.value.buffer);
      files.set(jobs[i].n, rel);
    });
  } else if (jobs.length) {
    imageNote = 'GEMINI_API_KEY is not set, so grey boxes stand in for the pictures.';
  }
  const pathFor = (n) => files.get(n) || PLACEHOLDER;

  reportProgress(80, 'Writing the pages');
  const fonts = (Array.isArray(plan.fonts) ? plan.fonts : []).map((f) => String(f)).filter((f) => /^[A-Za-z0-9 ]{2,40}$/.test(f)).slice(0, 3);
  const fontLink = fonts.length
    ? `<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts.map((f) => `family=${f.replace(/ /g, '+')}:wght@400;500;600;700`).join('&')}&display=swap" />` : '';
  fs.mkdirSync(path.join(siteDir, 'assets/css'), { recursive: true });
  fs.writeFileSync(path.join(siteDir, 'assets/css/site.css'), `*{box-sizing:border-box}img{max-width:100%}\n${cleanCss(plan.css, pathFor)}\n`);
  const brand = text(plan.brand?.name, 60) || 'My Website';
  for (const page of pages) {
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(text(page.title, 60))} | ${esc(brand)}</title>
<meta name="description" content="${esc(text(page.description, 160))}" />
${fontLink}
<link rel="stylesheet" href="assets/css/site.css" />
</head>
<body>
${cleanHtml(page.html, pages, pathFor)}
</body>
</html>
`;
    fs.writeFileSync(path.join(siteDir, page.slug === 'index' ? 'index.html' : `${page.slug}.html`), html);
  }
  return { pages, brand, imageCount: files.size, imageNote };
}

// ── build ────────────────────────────────────────────────────────────────────

export async function buildSiteWithAI({ folder, prompt, pages: mode = 'site', designLink = '', designImage = '', figmaToken = '' }) {
  const description = text(prompt, 2000);
  const hasDesign = Boolean(String(designLink || '').trim() || designImage);
  if (!hasDesign && description.length < 15) throw new Error('Describe the business or website in a sentence or two.');
  const apiKey = loadEnvKey();
  if (!apiKey) throw new Error('OPENAI_API_KEY is not set in .env.');
  const siteDir = path.join(CLONED_DIR, folder);
  if (fs.existsSync(siteDir)) throw new Error('That folder already exists.');

  if (hasDesign) {
    reportProgress(6, 'Reading the design');
    const reference = await loadDesignReference({ link: designLink, image: designImage, token: figmaToken });
    const built = await buildFromDesign({ apiKey, description, reference, folder, siteDir });
    try { attachLeadPhpToSite(siteDir); } catch { /* the form still posts to /leads/ in the preview */ }
    reportProgress(95, 'Website ready');
    return {
      success: true, url: `AI website builder (${reference.source})`, folder, title: built.brand, pagesCloned: built.pages.length,
      filesDownloaded: built.pages.length + 1 + built.imageCount, totalSize: '', previewUrl: `/cloned/${folder}/index.html`,
      downloadUrl: `/api/download?folder=${encodeURIComponent(folder)}`, imageNote: built.imageNote,
    };
  }

  try {
    const built = await buildFromDesign({ apiKey, description, reference: { images: [], notes: '' }, folder, siteDir, mode });
    try { attachLeadPhpToSite(siteDir); } catch { /* the form still posts to /leads/ in the preview */ }
    reportProgress(95, 'Website ready');
    return {
      success: true, url: 'AI website builder', folder, title: built.brand, pagesCloned: built.pages.length,
      filesDownloaded: built.pages.length + 1 + built.imageCount, totalSize: '', previewUrl: `/cloned/${folder}/index.html`,
      downloadUrl: `/api/download?folder=${encodeURIComponent(folder)}`, imageNote: built.imageNote,
    };
  } catch (err) {
    // Fall back to the fixed layout so the user still gets a site; start from a clean folder.
    if (/OPENAI_API_KEY|API key|quota|billing/i.test(err.message || '')) throw err;
    console.error(`[builder] custom design failed, using the standard layout: ${err.message}`);
    fs.rmSync(siteDir, { recursive: true, force: true });
  }

  reportProgress(8, 'Planning the website');
  const plan = await askPlan(apiKey, description, mode === 'landing' ? 'landing' : 'site');
  const seen = new Set();
  const pages = (Array.isArray(plan.pages) ? plan.pages : []).slice(0, 6).map((p, i) => ({ ...p, slug: i === 0 ? 'index' : slugOf(p.slug, `page-${i + 1}`), title: text(p.title, 40) || (i === 0 ? 'Home' : `Page ${i + 1}`) }))
    .filter((p) => !seen.has(p.slug) && seen.add(p.slug) && Array.isArray(p.sections) && p.sections.length);
  if (!pages.length) throw new Error('The AI did not return any pages. Try again with more detail.');

  // Pictures: only the few sections that asked for one, made at the same time.
  const jobs = [];
  for (const page of pages) {
    (page.sections || []).forEach((s, i) => { if (s?.imagePrompt && jobs.length < 3) jobs.push({ key: `${page.slug}:${i}`, prompt: `${text(s.imagePrompt, 400)}. Professional photograph, natural light, no text, no logos.`, alt: text(s.heading, 120) }); });
  }
  const images = new Map();
  const imgAlt = new Map();
  let imageNote = '';
  if (jobs.length && loadGeminiKey()) {
    reportProgress(35, 'Creating pictures');
    const made = await Promise.allSettled(jobs.map((j) => generateImage(j.prompt, { size: '1536x1024' })));
    made.forEach((m, i) => {
      if (m.status !== 'fulfilled') { imageNote = m.reason?.message || 'A picture could not be created.'; return; }
      const rel = `images/ai/site-${i + 1}${m.value.ext || '.png'}`;
      fs.mkdirSync(path.join(siteDir, 'images/ai'), { recursive: true });
      fs.writeFileSync(path.join(siteDir, rel), m.value.buffer);
      images.set(jobs[i].key, rel);
      imgAlt.set(jobs[i].key, jobs[i].alt);
    });
  } else if (jobs.length) {
    imageNote = 'GEMINI_API_KEY is not set, so the site uses colour instead of pictures.';
  }

  reportProgress(75, 'Writing the pages');
  fs.mkdirSync(path.join(siteDir, 'assets/css'), { recursive: true });
  fs.writeFileSync(path.join(siteDir, 'assets/css/site.css'), css(plan.theme));
  for (const page of pages) {
    fs.writeFileSync(path.join(siteDir, page.slug === 'index' ? 'index.html' : `${page.slug}.html`), pageHtml(plan, page, pages, images, imgAlt));
  }
  try { attachLeadPhpToSite(siteDir); } catch { /* contact form still posts to /leads/ in the preview */ }
  reportProgress(95, 'Website ready');

  return {
    success: true,
    url: 'AI website builder',
    folder,
    title: text(plan.brand?.name, 80) || folder,
    pagesCloned: pages.length,
    filesDownloaded: pages.length + 1 + images.size,
    totalSize: '',
    previewUrl: `/cloned/${folder}/index.html`,
    downloadUrl: `/api/download?folder=${encodeURIComponent(folder)}`,
    imageNote,
  };
}
