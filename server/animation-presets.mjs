import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';

/**
 * Animation layer for AI edits. The AI adds classes from this list to an element
 * ("cl-anim cl-fade-up cl-on-scroll") and may add custom keyframes; the CSS and the small
 * scroll-trigger script are written once per site and linked from every page that uses them.
 */
export const PRESET_NAMES = [
  'cl-fade-in', 'cl-fade-up', 'cl-fade-down', 'cl-fade-left', 'cl-fade-right',
  'cl-zoom-in', 'cl-zoom-out', 'cl-slide-up', 'cl-slide-left', 'cl-slide-right', 'cl-flip-in', 'cl-rotate-in',
  'cl-bounce', 'cl-pulse', 'cl-float', 'cl-shake', 'cl-spin', 'cl-wiggle', 'cl-glow', 'cl-marquee',
  'cl-hover-lift', 'cl-hover-zoom', 'cl-hover-glow', 'cl-hover-tilt', 'cl-hover-underline',
];

export const ANIMATION_CSS = `/* Cloner animations */
@keyframes cl-k-fade-in{from{opacity:0}to{opacity:1}}
@keyframes cl-k-fade-up{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
@keyframes cl-k-fade-down{from{opacity:0;transform:translateY(-40px)}to{opacity:1;transform:none}}
@keyframes cl-k-fade-left{from{opacity:0;transform:translateX(-40px)}to{opacity:1;transform:none}}
@keyframes cl-k-fade-right{from{opacity:0;transform:translateX(40px)}to{opacity:1;transform:none}}
@keyframes cl-k-zoom-in{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:none}}
@keyframes cl-k-zoom-out{from{opacity:0;transform:scale(1.2)}to{opacity:1;transform:none}}
@keyframes cl-k-slide-up{from{transform:translateY(100%)}to{transform:none}}
@keyframes cl-k-slide-left{from{transform:translateX(-100%)}to{transform:none}}
@keyframes cl-k-slide-right{from{transform:translateX(100%)}to{transform:none}}
@keyframes cl-k-flip-in{from{opacity:0;transform:perspective(600px) rotateX(70deg)}to{opacity:1;transform:none}}
@keyframes cl-k-rotate-in{from{opacity:0;transform:rotate(-12deg) scale(.9)}to{opacity:1;transform:none}}
@keyframes cl-k-bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-16px)}}
@keyframes cl-k-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
@keyframes cl-k-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
@keyframes cl-k-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
@keyframes cl-k-spin{to{transform:rotate(360deg)}}
@keyframes cl-k-wiggle{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes cl-k-glow{0%,100%{box-shadow:0 0 0 rgba(59,130,246,0)}50%{box-shadow:0 0 24px rgba(59,130,246,.7)}}
@keyframes cl-k-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}

.cl-anim{animation-duration:var(--cl-duration,.8s);animation-delay:var(--cl-delay,0s);animation-fill-mode:both;animation-timing-function:var(--cl-ease,ease-out);animation-iteration-count:var(--cl-count,1)}
.cl-fade-in{animation-name:cl-k-fade-in}.cl-fade-up{animation-name:cl-k-fade-up}.cl-fade-down{animation-name:cl-k-fade-down}
.cl-fade-left{animation-name:cl-k-fade-left}.cl-fade-right{animation-name:cl-k-fade-right}
.cl-zoom-in{animation-name:cl-k-zoom-in}.cl-zoom-out{animation-name:cl-k-zoom-out}
.cl-slide-up{animation-name:cl-k-slide-up}.cl-slide-left{animation-name:cl-k-slide-left}.cl-slide-right{animation-name:cl-k-slide-right}
.cl-flip-in{animation-name:cl-k-flip-in}.cl-rotate-in{animation-name:cl-k-rotate-in}
.cl-bounce{animation-name:cl-k-bounce;--cl-count:infinite;animation-timing-function:ease-in-out}
.cl-pulse{animation-name:cl-k-pulse;--cl-count:infinite;animation-timing-function:ease-in-out}
.cl-float{animation-name:cl-k-float;--cl-count:infinite;animation-duration:3s;animation-timing-function:ease-in-out}
.cl-shake{animation-name:cl-k-shake}.cl-wiggle{animation-name:cl-k-wiggle;--cl-count:infinite}
.cl-spin{animation-name:cl-k-spin;--cl-count:infinite;animation-duration:2s;animation-timing-function:linear}
.cl-glow{animation-name:cl-k-glow;--cl-count:infinite;animation-duration:2s}
.cl-marquee{animation-name:cl-k-marquee;--cl-count:infinite;animation-duration:20s;animation-timing-function:linear;display:flex;width:max-content}

/* Scroll trigger: waits (invisible) until the element enters the viewport. */
.cl-on-scroll:not(.cl-in-view){animation-play-state:paused;opacity:0}
.cl-on-scroll.cl-in-view{animation-play-state:running}

.cl-hover-lift,.cl-hover-zoom,.cl-hover-glow,.cl-hover-tilt{transition:transform .3s ease,box-shadow .3s ease}
.cl-hover-lift:hover{transform:translateY(-8px);box-shadow:0 14px 30px rgba(0,0,0,.18)}
.cl-hover-zoom:hover{transform:scale(1.06)}
.cl-hover-glow:hover{box-shadow:0 0 26px rgba(59,130,246,.65)}
.cl-hover-tilt:hover{transform:perspective(600px) rotateY(6deg) rotateX(3deg)}
.cl-hover-underline{position:relative;display:inline-block}
.cl-hover-underline::after{content:"";position:absolute;left:0;bottom:-2px;height:2px;width:100%;background:currentColor;transform:scaleX(0);transform-origin:left;transition:transform .3s ease}
.cl-hover-underline:hover::after{transform:scaleX(1)}

@media (prefers-reduced-motion:reduce){.cl-anim{animation:none!important;opacity:1!important}.cl-on-scroll{opacity:1!important}}
/* In the editor, scroll-triggered elements stay visible so they can be selected. */
html.cloner-editor-mode .cl-on-scroll{opacity:1!important}
`;

export const ANIMATION_JS = `/* Cloner animations: start scroll-triggered animations when they enter the viewport. */
(function(){
  var els=[].slice.call(document.querySelectorAll('.cl-on-scroll'));
  if(!els.length)return;
  if(!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('cl-in-view')});return}
  var io=new IntersectionObserver(function(entries){entries.forEach(function(en){
    if(en.isIntersecting){en.target.classList.add('cl-in-view');io.unobserve(en.target)}
  })},{threshold:.15});
  els.forEach(function(e){io.observe(e)});
})();
`;

const CSS_FILE = 'assets/css/cloner-animations.css';
const CUSTOM_CSS_FILE = 'assets/css/cloner-ai-animations.css';
const JS_FILE = 'assets/js/cloner-animations.js';

function write(siteDir, rel, content, { append = false } = {}) {
  const full = path.join(siteDir, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  if (append) fs.appendFileSync(full, content); else fs.writeFileSync(full, content);
}

/** Only allow keyframes/rules the AI scoped under cl- names, so it cannot restyle the whole site. */
export function sanitizeAnimationCss(css) {
  const text = String(css || '').replace(/<\/?style[^>]*>/gi, '').replace(/@import[^;]+;/gi, '').trim();
  if (!text || /expression\(|javascript:|url\(\s*['"]?\s*(?:https?:)?\/\//i.test(text)) return '';
  return text.slice(0, 20000);
}

/** Write the shared files and link them into a page that uses animation classes. */
export function ensureAnimationAssets(siteDir, html, pageFile, { customCss = '' } = {}) {
  write(siteDir, CSS_FILE, ANIMATION_CSS);
  write(siteDir, JS_FILE, ANIMATION_JS);
  const css = sanitizeAnimationCss(customCss);
  if (css) write(siteDir, CUSTOM_CSS_FILE, `\n/* ${new Date().toISOString()} */\n${css}\n`, { append: true });

  const dir = path.posix.dirname(pageFile.replace(/\\/g, '/'));
  const prefix = dir === '.' ? '' : '../'.repeat(dir.split('/').length);
  const $ = cheerio.load(html, { decodeEntities: false });
  const addLink = (rel) => {
    if (!$(`link[href$="${rel}"]`).length) $('head').append(`<link rel="stylesheet" href="${prefix}${rel}">`);
  };
  addLink(CSS_FILE);
  if (css || fs.existsSync(path.join(siteDir, CUSTOM_CSS_FILE))) addLink(CUSTOM_CSS_FILE);
  if (!$(`script[src$="${JS_FILE}"]`).length) $('body').append(`<script src="${prefix}${JS_FILE}"></script>`);
  return $.html();
}

export function usesAnimation(html, customCss = '') {
  return /\bcl-(?:anim|on-scroll|hover-[a-z]+)\b/.test(html || '') || Boolean(String(customCss || '').trim());
}
