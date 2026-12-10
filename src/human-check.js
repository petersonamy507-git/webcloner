/**
 * Live browser dashboard for clone jobs: pause / resume, and the "are you human?"
 * check that a real person completes in a live view of the cloner's browser.
 */
const post = (url, body) => fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body || {}),
}).then((r) => r.json().catch(() => ({})));

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let panel;
let liveTimer;
let tickTimer;
let jobId = null;
let viewport = { width: 1440, height: 900 };
let alerted = new Set();
let readySent = false;
let skew = 0; // server clock minus this page's clock
let lastFrame = 0;
let frameFailed = false;
let lastHuman = null;
let titleTimer;
const baseTitle = document.title;

export function askNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
}

/** Tell the person a clone needs them: browser notification, flashing tab title, chime. */
function alertPerson(job) {
  if (alerted.has(job.id)) return;
  alerted.add(job.id);
  let host = job.url;
  try { host = new URL(job.url).hostname; } catch { /* keep as is */ }
  const text = `${host} needs a person to complete an "are you human?" check.`;
  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification('Clone needs you', { body: text }); } catch { /* not allowed here */ }
  }
  clearInterval(titleTimer);
  let on = false;
  titleTimer = setInterval(() => {
    on = !on;
    document.title = on ? '⚠ Clone needs you' : baseTitle;
    if (!document.hidden && on === false) { clearInterval(titleTimer); document.title = baseTitle; }
  }, 1000);
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.connect(ctx.destination);
    osc.frequency.value = 880;
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch { /* no sound */ }
}

function build(host) {
  panel = document.createElement('div');
  panel.id = 'humanPanel';
  panel.className = 'human-panel d-none';
  panel.innerHTML = `
    <div class="human-head"><i class="bi bi-person-raised-hand me-2"></i><strong>A person is needed</strong>
      <span id="humanConn" class="human-conn ms-auto me-3" title="Connection to the cloner's browser"></span><span id="humanTimer"></span></div>
    <p class="human-text" id="humanText"></p>
    <div id="humanConsent">
      <label class="d-flex gap-2 align-items-start mb-2">
        <input type="checkbox" id="humanAuthBox" class="mt-1" />
        <span>I own this website or have the owner's permission to clone it, and I will complete the check myself.</span>
      </label>
      <button type="button" class="btn btn-sm btn-primary" id="humanAuthBtn" disabled>Show the check</button>
    </div>
    <div id="humanLive" class="d-none">
      <div class="human-frame" id="humanFrame" tabindex="0" title="Click here, then type on your keyboard"><img id="humanImg" alt="Live view of the cloner's browser" draggable="false" /></div>
      <div class="human-tools">
        <input type="text" id="humanType" class="form-control form-control-sm" placeholder="Type here, then press Send (for text fields)" maxlength="200" />
        <button type="button" class="btn btn-sm btn-outline-secondary" id="humanSend">Send</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-key="Enter">Enter</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-key="Tab">Tab</button>
        <button type="button" class="btn btn-sm btn-outline-secondary" id="humanMore">Add 5 minutes</button>
      </div>
      <div class="human-diag" id="humanDiag"></div>
      <div class="human-hint">Click inside the picture as you would on the site. For Press and Hold, keep the mouse button down for as long as the site asks. The clone continues by itself once the check is gone.</div>
    </div>`;
  host.after(panel);

  const img = panel.querySelector('#humanImg');
  const act = (body) => jobId && post(`/api/clone-jobs/${jobId}/input`, body);
  // Press and hold works like on the real site: how long you hold is how long it is held there.
  let pressed = null;
  const at = (e) => {
    const r = img.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * viewport.width, y: ((e.clientY - r.top) / r.height) * viewport.height };
  };
  img.addEventListener('mousedown', (e) => { e.preventDefault(); pressed = { ...at(e), t: Date.now() }; });
  const touchAt = (t) => at({ clientX: t.clientX, clientY: t.clientY });
  img.addEventListener('touchstart', (e) => { e.preventDefault(); frame.focus(); pressed = { ...touchAt(e.touches[0]), t: Date.now() }; }, { passive: false });
  img.addEventListener('touchend', (e) => { e.preventDefault(); release(); }, { passive: false });
  const release = () => {
    if (!pressed) return;
    const { x, y, t } = pressed;
    pressed = null;
    const ms = Date.now() - t;
    act(ms > 350 ? { type: 'hold', x, y, ms } : { type: 'click', x, y });
  };
  window.addEventListener('mouseup', release);

  img.addEventListener('wheel', (e) => { e.preventDefault(); act({ type: 'scroll', dy: e.deltaY }); }, { passive: false });
  // Real keyboard: once the picture is focused, keys go to the website's page.
  const frame = panel.querySelector('#humanFrame');
  img.addEventListener('mousedown', () => frame.focus());
  frame.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const named = { Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Delete', Escape: 'Escape', ' ': 'Space', Home: 'Home', End: 'End',
      PageUp: 'PageUp', PageDown: 'PageDown', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight' };
    if (named[e.key]) { e.preventDefault(); act({ type: 'key', key: named[e.key] }); }
    else if (e.key.length === 1) { e.preventDefault(); act({ type: 'type', text: e.key }); }
  });
  const box = panel.querySelector('#humanAuthBox');
  const authBtn = panel.querySelector('#humanAuthBtn');
  box.addEventListener('change', () => { authBtn.disabled = !box.checked; });
  authBtn.addEventListener('click', async () => {
    authBtn.disabled = true;
    await post(`/api/clone-jobs/${jobId}/authorize`, { confirm: true });
  });
  const type = panel.querySelector('#humanType');
  panel.querySelector('#humanSend').addEventListener('click', () => { if (type.value) { act({ type: 'type', text: type.value }); type.value = ''; } });
  panel.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => act({ type: 'key', key: b.dataset.key })));
  const more = panel.querySelector('#humanMore');
  more.addEventListener('click', async () => {
    more.disabled = true;
    await act({ type: 'extend' }); // changes the backend's deadline; the timer below follows it
    setTimeout(() => { more.disabled = false; }, 2500);
  });
}

function refreshLive() {
  const img = panel?.querySelector('#humanImg');
  if (!img || !jobId) return;
  const next = new Image();
  next.onerror = () => { frameFailed = true; showConn(); };
  next.onload = () => {
    frameFailed = false; lastFrame = Date.now();
    img.src = next.src;
    if (!readySent) {
      readySent = true;
      post(`/api/clone-jobs/${jobId}/ready`).then((r) => { if (r.detail) readySent = false; }).catch(() => { readySent = false; }); // retried on the next frame if it failed
    } // the countdown starts now
  };
  next.src = `/api/clone-jobs/${jobId}/live?t=${Date.now()}`;
}

const DIAG = {
  'browser-worker-stopped': 'The cloner\'s browser has stopped. The job will report why.',
  'browser-not-responding': 'The cloner\'s browser is not responding.',
  'input-not-reaching-browser': 'Your clicks are not reaching the browser.',
  'site-rejected-input': 'Your input reached the browser, but the website rejected it. This check may not accept the cloner\'s browser; ask the site owner to allow this server, or import a saved copy.',
  'waiting-for-confirmation': 'Confirm permission to show the live view.',
  'waiting-for-live-view': 'Waiting for the live view to load.',
};

function showConn() {
  const c = panel?.querySelector('#humanConn');
  if (!c || !lastHuman) return;
  let label = 'Live';
  let cls = 'ok';
  if (!lastHuman.authorized) { label = 'Not started'; cls = 'idle'; }
  else if (frameFailed || (lastFrame && Date.now() - lastFrame > 5000)) { label = 'Reconnecting…'; cls = 'bad'; }
  else if ((lastHuman.workerAgeMs || 0) > 8000) { label = 'Browser not responding'; cls = 'bad'; }
  else if (!lastFrame) { label = 'Connecting…'; cls = 'idle'; }
  c.innerHTML = `<span class="dot ${cls}"></span>${label}`;
  const diag = panel.querySelector('#humanDiag');
  if (diag) diag.textContent = lastHuman.paused ? '' : (DIAG[lastHuman.diagnosis] || '');
}

function tick(human) {
  showConn();
  const t = panel.querySelector('#humanTimer');
  if (!human.authorized) {
    const left = Math.max(0, Math.round(((human.confirmDeadline || 0) - (Date.now() + skew)) / 1000));
    t.textContent = `Confirm within ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    t.classList.remove('text-danger');
  } else if (!human.deadline) {
    t.textContent = 'Opening the view… the timer starts when it is ready';
    t.classList.remove('text-danger');
  } else {
    const left = Math.max(0, Math.round((human.deadline - (Date.now() + skew)) / 1000));
    t.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`;
    t.classList.toggle('text-danger', left < 60);
  }
}

export function stopHuman() {
  clearInterval(liveTimer); clearInterval(tickTimer); clearInterval(titleTimer);
  document.title = baseTitle;
  liveTimer = tickTimer = null;
  panel?.classList.add('d-none');
  jobId = null;
  readySent = false;
}

/** Called with every status poll of the watched job. */
export function renderHuman(job, host) {
  if (!panel) build(host);
  const human = job.human;
  if (!['needs_human', 'paused'].includes(job.status) || !human) {
    if (panel && !panel.classList.contains('d-none')) stopHuman();
    return;
  }
  if (jobId !== job.id) readySent = false; // a different job: tell the server again when its view is ready
  lastHuman = human;
  if (human.serverNow) skew = human.serverNow - Date.now(); // countdown follows the server's clock
  jobId = job.id;
  viewport = human.viewport || viewport;
  panel.classList.remove('d-none');
  if (job.status === 'needs_human') alertPerson(job);
  let site = job.url;
  try { site = new URL(job.url).hostname; } catch { /* keep */ }
  panel.querySelector('#humanText').textContent = human.paused
    ? 'Paused. The timer is stopped until you resume.'
    : `${site} is asking to confirm you are human. The cloner does not solve it: you complete it here, like in a normal browser.`;
  panel.querySelector('#humanConsent').classList.toggle('d-none', human.authorized);
  panel.querySelector('#humanLive').classList.toggle('d-none', !human.authorized);
  clearInterval(tickTimer);
  if (!human.paused) { tick(human); tickTimer = setInterval(() => tick(human), 1000); } else panel.querySelector('#humanTimer').textContent = 'Paused';
  const more = panel.querySelector('#humanMore');
  if (human.extendSeconds) more.textContent = `Add ${Math.round(human.extendSeconds / 60)} minutes`;
  if (human.authorized && !liveTimer) { refreshLive(); liveTimer = setInterval(refreshLive, 900); }
}

/** Pause / resume button next to Cancel. */
export function bindPause(button, getJobId, onChange) {
  button?.addEventListener('click', async () => {
    const id = getJobId();
    if (!id) return;
    button.disabled = true;
    const paused = button.dataset.paused === '1';
    await post(`/api/clone-jobs/${id}/${paused ? 'resume' : 'pause'}`);
    button.disabled = false;
    onChange?.();
  });
}

export function syncPauseButton(button, job) {
  if (!button) return;
  const canPause = ['running', 'needs_human'].includes(job.status);
  const paused = job.status === 'paused';
  button.classList.toggle('d-none', !(canPause || paused));
  button.dataset.paused = paused ? '1' : '0';
  button.innerHTML = paused ? '<i class="bi bi-play-fill me-1"></i>Resume' : '<i class="bi bi-pause-fill me-1"></i>Pause';
}

const FAILURE_TITLES = {
  HUMAN_VERIFICATION_REQUIRED: 'Authorized access required',
  VERIFICATION_TIMEOUT: 'Verification timed out',
  AUTHORIZATION_REQUIRED: 'Permission not confirmed',
  VERIFICATION_CANCELLED: 'Verification cancelled',
  PAUSE_TIMEOUT: 'Paused too long',
  BROWSER_DISCONNECTED: 'Browser disconnected',
  UNSUPPORTED_BROWSER: 'Browser not supported by the website',
  ACCESS_DENIED: 'Access denied',
};

/** A clear failure report: what happened (code), and what to do next. */
export function failureText(job) {
  const f = job.failure;
  if (!f) return job.error || 'Clone failed. Please try again.';
  const title = FAILURE_TITLES[f.code];
  return title ? `${title}. ${f.hint || f.message}` : (job.error || f.message);
}

export { esc };

const BLOCKED_CODES = ['HUMAN_VERIFICATION_REQUIRED', 'VERIFICATION_TIMEOUT', 'ACCESS_DENIED', 'UNSUPPORTED_BROWSER'];

/** When access stays blocked: what to ask the site owner, with the server IP and a message to copy. */
export function blockedHelp(job) {
  const f = job.failure;
  if (!f || !BLOCKED_CODES.includes(f.code)) return '';
  let host = job.url;
  try { host = new URL(job.url).hostname; } catch { /* keep */ }
  const ip = f.serverIp || '';
  const letter = `Hello,\n\nI would like to make an authorized copy of ${host}. Our cloning server is being stopped by the site's "are you human?" protection.\n\nCould you please allowlist ${ip ? `this IP address: ${ip}` : 'our server IP address (I will send it on request)'}, or pause the check for it? It will only be used to copy ${host}. I own this website or have the owner's permission to copy it.\n\nThank you.`;
  return `<div class="blocked-help mt-3">
    <strong>Access is still blocked. What to do:</strong>
    <ol class="mb-2 mt-1">
      <li>Contact the website owner or their hosting / security provider.</li>
      <li>Ask them to allowlist ${ip ? `<code>${esc(ip)}</code>` : 'this server\'s IP address'} (or to pause the bot check for it).</li>
      <li>Clone again once they confirm.</li>
    </ol>
    <textarea class="form-control form-control-sm" rows="7" readonly>${esc(letter)}</textarea>
    <button type="button" class="btn btn-sm btn-ghost mt-2" data-copy-letter>Copy this message</button>
  </div>`;
}
