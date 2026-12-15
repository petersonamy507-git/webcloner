/**
 * "Remove the popup": many popups are created by scripts when the page runs (newsletter and offer
 * boxes, modals, lightboxes, chat prompts), so there is no markup in the saved page to edit.
 * This adds a small script to every page that closes them as they appear, plus the ones already
 * in the markup. It never touches the header, navigation or normal page content.
 */
import fs from 'fs';
import path from 'path';
import { listPages } from './site-utils.mjs';

export const POPUP_REQUEST = /\b(remove|hide|close|disable|delete|get rid of|turn off|stop|kill|block)\b[^.]{0,40}\b(pop-?ups?|modals?|overlays?|lightbox(es)?|interstitials?|newsletter (box|form|prompt)|subscribe (box|prompt)|offer (box|banner))\b/i;

const SCRIPT_PATH = 'assets/js/cloner-no-popup.js';

export const SCRIPT = `/* Added by the AI editor: closes popups, modals and overlays. Delete this file and its <script> tag to bring them back. */
(function () {
  var NAMED = /(^|[\\s_-])(pop-?up|popup|modal|lightbox|overlay|newsletter|subscribe|interstitial|exit-?intent|optin|fancybox|mfp|klaviyo|pum|elementor-popup|sp_message|age-?gate|promo-?bar)/i;
  var KNOWN = '[role=dialog],[role=alertdialog],[aria-modal=true],dialog[open],.modal.show,.modal.in,.modal-backdrop,.popup-overlay,.pum-overlay,.fancybox-container,.mfp-wrap,.mfp-bg,.elementor-popup-modal,.lightbox,.swal2-container,.ReactModalPortal,[id^=popup],[class*=exit-intent],[class*=newsletter-popup]';
  var KEEP = 'header,nav,footer,main,form[action],[data-cloner-id],[data-cloner-passthrough],#cloner-editor-ui';
  function area(el) {
    var r = el.getBoundingClientRect();
    return (r.width * r.height) / Math.max(1, innerWidth * innerHeight);
  }
  function isShell(el) {
    // Never remove the page itself, its header / navigation, or the editor's own controls.
    if (el === document.body || el === document.documentElement) return true;
    if (el.matches && el.matches('header,nav,footer,main')) return true;
    if (el.querySelector && el.querySelector('header,nav,main') && !el.matches(KNOWN)) return true;
    if (el.closest && el.closest('[data-cloner-id]') && !el.matches(KNOWN)) return false;
    return Boolean(el.hasAttribute && Array.prototype.some.call(el.attributes, function (a) { return /^data-cloner-(ui|editor)/.test(a.name); }));
  }
  function popupLike(el) {
    if (!el || el.nodeType !== 1 || isShell(el)) return false;
    if (el.matches(KNOWN)) return true;
    var s = getComputedStyle(el);
    if (s.position !== 'fixed' && s.position !== 'sticky') return false;
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    var named = NAMED.test((el.id || '') + ' ' + (typeof el.className === 'string' ? el.className : ''));
    var z = parseInt(s.zIndex, 10) || 0;
    // Covers a good part of the screen, or is a named popup box; a slim sticky header is neither.
    return (named && z > 0) || (area(el) > 0.3 && z >= 100 && !el.querySelector('nav'));
  }
  function close(el) {
    el.setAttribute('data-popup-removed', '');
    el.style.setProperty('display', 'none', 'important');
  }
  function sweep() {
    var found = false;
    document.querySelectorAll(KNOWN).forEach(function (el) { if (!isShell(el)) { close(el); found = true; } });
    // Only fixed boxes can be popups, and those have no offsetParent: a cheap test that skips almost every element.
    var all = document.body ? document.body.getElementsByTagName('*') : [];
    for (var i = 0; i < all.length && i < 6000; i++) {
      var el = all[i];
      if (el.offsetParent !== null || el.hasAttribute('data-popup-removed')) continue;
      var s = getComputedStyle(el);
      if ((s.position === 'fixed' || s.position === 'sticky') && popupLike(el)) { close(el); found = true; }
    }
    if (found) {
      // Pages lock scrolling while a popup is open: give it back.
      [document.documentElement, document.body].forEach(function (n) {
        n.classList.remove('modal-open', 'no-scroll', 'overflow-hidden', 'popup-open', 'mfp-zoom-out-cur', 'fancybox-active');
        n.style.setProperty('overflow', 'auto', 'important');
        n.style.removeProperty('padding-right');
      });
    }
  }
  var timer;
  var runs = 0;
  var observer;
  function run() {
    // Closing a popup changes the page, which must not trigger another sweep: look away while sweeping.
    if (observer) observer.disconnect();
    try { sweep(); } catch (e) { /* never break the page */ }
    runs++;
    if (observer && runs < 40) observer.observe(document.documentElement, { childList: true, subtree: true });
  }
  // Only new elements matter (a popup being added). Animations change classes and styles all the time,
  // and reacting to every one of those froze busy pages.
  function later() { clearTimeout(timer); timer = setTimeout(run, 600); }
  function start() {
    run();
    observer = new MutationObserver(later);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    [1500, 4000, 9000].forEach(function (ms) { setTimeout(run, ms); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
`;

export function removePopups(siteDir) {
  const target = path.join(siteDir, SCRIPT_PATH);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, SCRIPT, 'utf8');

  let changed = 0;
  for (const { file } of listPages(siteDir)) {
    const full = path.join(siteDir, file);
    let html = fs.readFileSync(full, 'utf8');
    if (html.includes('cloner-no-popup.js')) continue;
    const depth = file.split('/').length - 1;
    const tag = `<script src="${'../'.repeat(depth)}${SCRIPT_PATH}" data-cloner-popup></script>`;
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${tag}\n</body>`) : `${html}\n${tag}`;
    fs.writeFileSync(full, html, 'utf8');
    changed += 1;
  }
  return {
    success: true,
    changed: true,
    summary: `Popups, modals and overlays are now closed automatically on ${changed || 'all'} page${changed === 1 ? '' : 's'}, including ones the site's scripts open after the page loads. The header and navigation are not affected.`,
    filesChanged: [SCRIPT_PATH, ...(changed ? ['index.html'] : [])],
    assetsUsed: [],
  };
}
