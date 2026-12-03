import * as cheerio from 'cheerio';

/**
 * Third-party chat / support / sign-up widgets (Zendesk, Intercom, Drift, Tawk, Crisp,
 * HubSpot chat, LiveChat, Tidio, Freshchat, Olark, Zopim) are not part of the site being
 * cloned. Their scripts phone home to the original vendor account, fail on the clone and
 * leave a launcher button covering the page, so they are removed from every cloned page.
 */
const WIDGET_SRC_RE = /zendesk|zdassets|zopim|ze-snippet|intercom(?:cdn)?\.|widget\.intercom|drift(?:cdn)?\.com|js\.driftt|tawk\.to|crisp\.chat|client\.crisp|livechatinc|tidio|freshchat|freshworks|olark|smartsuppchat|zdusercontent|hs-scripts\.com\/.*conversations|js\.usemessages|userlike|helpscout|beacon-v2|chatra|jivosite|jivo\.chat|manychat|botpress|gorgias|kustomer|podium\.com|birdeye|chat-widget|livechat/i;
const WIDGET_INLINE_RE = /zE\(|zESettings|\$zopim|Intercom\(|window\.intercomSettings|drift\.load|driftt|Tawk_API|\$crisp|CRISP_WEBSITE_ID|__lc\.license|tidioChatApi|fcWidget|olark\(|HubSpotConversations|Beacon\(|Chatra\(/;
const WIDGET_ID_CLASS_RE = /(?:^|[\s_-])(?:launcher|zopim|zendesk|zEWidget|intercom-(?:lightweight-app|container|frame)|drift-(?:frame|widget)|tawk|crisp-client|hubspot-messages-iframe-container|livechat|tidio|freshchat|fc_frame|olark|jivo|chatra|chat-widget|chat-launcher|helpcrunch|smartsupp)/i;

const SCROLL_LOCK_CLASSES = ['modal-open', 'no-scroll', 'noscroll', 'overflow-hidden', 'popup-open', 'body-lock', 'is-locked'];

export function stripThirdPartyWidgets(html) {
  if (!html || typeof html !== 'string') return html;
  if (!/zendesk|zdassets|zopim|intercom|drift|tawk|crisp|livechat|tidio|freshchat|olark|jivo|chatra|launcher|chat-widget|hubspot|helpscout|smartsupp|gorgias|modal-open|modal-backdrop/i.test(html)) return html;

  const $ = cheerio.load(html, { decodeEntities: false });

  $('script').each((_, el) => {
    const src = $(el).attr('src') || '';
    const id = $(el).attr('id') || '';
    const text = src ? '' : ($(el).html() || '');
    if ((src && WIDGET_SRC_RE.test(src)) || /^ze-snippet$/i.test(id) || (!src && WIDGET_INLINE_RE.test(text) && text.length < 20000)) {
      $(el).remove();
    }
  });
  $('link[href]').each((_, el) => {
    if (WIDGET_SRC_RE.test($(el).attr('href') || '')) $(el).remove();
  });
  $('iframe').each((_, el) => {
    const src = $(el).attr('src') || '';
    const sig = `${$(el).attr('id') || ''} ${$(el).attr('class') || ''} ${$(el).attr('title') || ''}`;
    if (WIDGET_SRC_RE.test(src) || WIDGET_ID_CLASS_RE.test(sig) || /chat|launcher|messaging/i.test($(el).attr('title') || '')) {
      $(el).remove();
    }
  });
  // Only remove widget containers that sit directly in <body> (or are position:fixed) so
  // ordinary page content whose class happens to contain "chat" is left alone.
  $('body > *, body > * > *').each((_, el) => {
    const id = $(el).attr('id') || '';
    const cls = $(el).attr('class') || '';
    if (!id && !cls) return;
    if (WIDGET_ID_CLASS_RE.test(id) || WIDGET_ID_CLASS_RE.test(cls)) {
      if (el.tagName === 'main' || el.tagName === 'header' || el.tagName === 'footer') return;
      if ($(el).find('h1, h2, p').length > 6) return; // a content section, not a launcher
      $(el).remove();
    }
  });
  $('.modal-backdrop, .modal-backdrop.show, .fancybox-overlay').remove();

  // Scroll locks left behind by popups that were open when the page was captured.
  const lockSelector = 'html, body';
  $(lockSelector).each((_, el) => {
    const $el = $(el);
    const classes = ($el.attr('class') || '').split(/\s+/).filter((c) => c && !SCROLL_LOCK_CLASSES.includes(c));
    if (classes.length) $el.attr('class', classes.join(' ')); else $el.removeAttr('class');
    const style = $el.attr('style');
    if (style) {
      const cleaned = style.replace(/overflow(?:-y)?\s*:\s*hidden\s*;?/gi, '').replace(/padding-right\s*:\s*\d+px\s*;?/gi, '').trim();
      if (cleaned) $el.attr('style', cleaned); else $el.removeAttr('style');
    }
  });

  // Dialogs that were open at capture time (sign-up / newsletter pop-ups) start closed.
  // Their triggers still work: Bootstrap and the site's own scripts toggle them later.
  $('.modal.show, .modal[style*="display: block"], [role="dialog"][aria-modal="true"].show').each((_, el) => {
    const $el = $(el);
    $el.removeClass('show');
    $el.attr('aria-hidden', 'true');
    $el.removeAttr('aria-modal');
    const style = ($el.attr('style') || '').replace(/display\s*:\s*block\s*;?/gi, '').trim();
    $el.attr('style', `${style}${style && !style.endsWith(';') ? ';' : ''} display: none;`.trim());
  });

  return $.html();
}
