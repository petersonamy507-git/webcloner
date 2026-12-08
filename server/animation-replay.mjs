import fs from 'fs';
import path from 'path';

/**
 * A CSS entrance animation added by the AI runs once, at page load, so anything below the
 * fold has finished before the visitor scrolls to it and looks like nothing happened.
 * This script holds those animations at their first frame until the element is on screen.
 * It uses the Web Animations API, so the page's HTML is never modified (nothing to save).
 */
const SCRIPT_FILE = 'assets/js/cloner-animation-replay.js';

const SCRIPT = `/* Cloner: play AI-added entrance animations when they scroll into view. */
(function () {
  function start() {
    if (!('IntersectionObserver' in window) || !Element.prototype.getAnimations) return;
    var selectors = [];
    function walk(rules) {
      [].forEach.call(rules, function (rule) {
        if (rule.media && !window.matchMedia(rule.media.mediaText).matches) return;
        if (rule.selectorText && rule.style.animationName && rule.style.animationName !== 'none') selectors.push(rule.selectorText);
        else if (rule.cssRules && !rule.selectorText && rule.type !== 7) walk(rule.cssRules);
      });
    }
    [].forEach.call(document.styleSheets, function (sheet) {
      if (!/cloner-ai-(edits|animations)\\.css/.test(sheet.href || '')) return;
      try { walk(sheet.cssRules); } catch (e) {}
    });
    var held = new Map();
    selectors.forEach(function (selector) {
      var els = [];
      try { els = document.querySelectorAll(selector); } catch (e) {}
      [].forEach.call(els, function (el) {
        if (held.has(el)) return;
        var once = el.getAnimations().filter(function (a) {
          return a.animationName && a.effect && a.effect.getTiming().iterations !== Infinity;
        });
        if (!once.length) return;
        once.forEach(function (a) { a.pause(); a.currentTime = 0; });
        held.set(el, once);
      });
    });
    if (!held.size) return;
    // Watch the parent: an element that starts shifted off-screen would never count as visible.
    var watched = new Map();
    held.forEach(function (anims, el) {
      var target = el.parentElement || el;
      watched.set(target, (watched.get(target) || []).concat(anims));
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        watched.get(entry.target).forEach(function (a) { a.play(); });
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    watched.forEach(function (anims, target) { io.observe(target); });
  }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
})();
`;

/** Write the script and add it to a page (once). Returns the page HTML. */
export function linkAnimationReplay(siteDir, pageFile, html) {
  const full = path.join(siteDir, SCRIPT_FILE);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, SCRIPT);
  if (html.includes('cloner-animation-replay.js') || !html.includes('</head>')) return html;
  const src = path.posix.relative(path.posix.dirname(pageFile), SCRIPT_FILE);
  return html.replace('</head>', () => `  <script defer src="${src}"></script>\n</head>`);
}
