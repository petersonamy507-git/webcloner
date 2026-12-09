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
      <span id="humanTimer" class="ms-auto"></span></div>
    <p class="human-text" id="humanText"></p>
    <div id="humanConsent">
      <label class="d-flex gap-2 align-items-start mb-2">
        <input type="checkbox" id="humanAuthBox" class="mt-1" />
        <span>I own this website or have the owner's permission to clone it, and I will complete the check myself.</span>
      </label>
      <button type="button" class="btn btn-sm btn-primary" id="humanAuthBtn" disabled>Show the check</button>
    </div>
    <div id="humanLive" class="d-none">
      <div class="human-frame"><img id="humanImg" alt="Live view of the cloner's browser" draggable="false" /></div>
      <div class="human-tools">
        <input type="text" id="humanType" class="form-control form-control-sm" placeholder="Type here, then press Send (for text fields)" maxlength="200" />
        <button type="button" class="btn btn-sm btn-ghost" id="humanSend">Send</button>
        <button type="button" class="btn btn-sm btn-ghost" data-key="Enter">Enter</button>
        <button type="button" class="btn btn-sm btn-ghost" data-key="Tab">Tab</button>
        <button type="button" class="btn btn-sm btn-ghost" id="humanMore">Add 5 minutes</button>
      </div>
      <div class="human-hint">Click inside the picture exactly as you would on the site. The clone continues by itself once the check is gone.</div>
    </div>`;
  host.after(panel);

  const img = panel.querySelector('#humanImg');
  const act = (body) => jobId && post(`/api/clone-jobs/${jobId}/input`, body);
  img.addEventListener('click', (e) => {
    const r = img.getBoundingClientRect();
    act({ type: 'click', x: ((e.clientX - r.left) / r.width) * viewport.width, y: ((e.clientY - r.top) / r.height) * viewport.height });
  });
  img.addEventListener('wheel', (e) => { e.preventDefault(); act({ type: 'scroll', dy: e.deltaY }); }, { passive: false });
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
  panel.querySelector('#humanMore').addEventListener('click', () => act({ type: 'extend' }));
}

function refreshLive() {
  const img = panel?.querySelector('#humanImg');
  if (!img || !jobId) return;
  const next = new Image();
  next.onload = () => { img.src = next.src; };
  next.src = `/api/clone-jobs/${jobId}/live?t=${Date.now()}`;
}

function tick(deadline) {
  const t = panel.querySelector('#humanTimer');
  const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
  t.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`;
  t.classList.toggle('text-danger', left < 60);
}

export function stopHuman() {
  clearInterval(liveTimer); clearInterval(tickTimer); clearInterval(titleTimer);
  document.title = baseTitle;
  liveTimer = tickTimer = null;
  panel?.classList.add('d-none');
  jobId = null;
}

/** Called with every status poll of the watched job. */
export function renderHuman(job, host) {
  if (!panel) build(host);
  const human = job.human;
  if (!['needs_human', 'paused'].includes(job.status) || !human) {
    if (panel && !panel.classList.contains('d-none')) stopHuman();
    return;
  }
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
  if (human.deadline && !human.paused) { tick(human.deadline); tickTimer = setInterval(() => tick(human.deadline), 1000); }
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
};

/** A clear failure report: what happened (code), and what to do next. */
export function failureText(job) {
  const f = job.failure;
  if (!f) return job.error || 'Clone failed. Please try again.';
  const title = FAILURE_TITLES[f.code];
  return title ? `${title}. ${f.hint || f.message}` : (job.error || f.message);
}

export { esc };
