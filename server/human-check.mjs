/**
 * Human verification and pause/resume for a clone job.
 *
 * A control folder (CLONER_CONTROL_DIR, one per job) is the only channel between the
 * API and this process. The worker never solves a check itself: when a site shows an
 * "are you human?" screen it publishes a live picture of its browser, and a real,
 * authorised person completes the check there by clicking and typing.
 *
 *   worker writes: state.json, live.jpg
 *   API writes:    authorized, pause, inbox/<n>.json (click | type | key | scroll | extend | done)
 */
import fs from 'fs';
import path from 'path';

export const CODES = {
  blocked: 'HUMAN_VERIFICATION_REQUIRED',
  timeout: 'VERIFICATION_TIMEOUT',
  unauthorized: 'AUTHORIZATION_REQUIRED',
  cancelled: 'VERIFICATION_CANCELLED',
  pauseTimeout: 'PAUSE_TIMEOUT',
  disconnected: 'BROWSER_DISCONNECTED',
  unsupported: 'UNSUPPORTED_BROWSER',
  denied: 'ACCESS_DENIED',
};
export const FAILURE_CODES = new Set(Object.values(CODES));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const controlDir = () => process.env.CLONER_CONTROL_DIR || '';
/** A page that is mid-navigation can leave a call hanging: give up on it after a few seconds. */
const within = (promise, ms = 6000) => Promise.race([promise, sleep(ms).then(() => { throw new Error('timed out'); })]);
const fail = (code, message) => Object.assign(new Error(message), { code });

export function setControlDir(dir) {
  if (dir) {
    fs.mkdirSync(path.join(dir, 'inbox'), { recursive: true });
    process.env.CLONER_CONTROL_DIR = dir;
  }
}
export const hasControl = () => Boolean(controlDir());

/** Detailed verification log: one JSON line per event, in the job's control folder and the server log. */
export function vlog(event, data = {}) {
  const line = JSON.stringify({ t: new Date().toISOString(), event, ...data });
  try { if (controlDir()) fs.appendFileSync(path.join(controlDir(), 'events.log'), `${line}\n`); } catch { /* best effort */ }
  process.stderr.write(`@@log ${line}\n`);
}

function emit(event) {
  process.stderr.write(`@@progress ${JSON.stringify(event)}\n`);
}

const paused = () => Boolean(controlDir()) && fs.existsSync(path.join(controlDir(), 'pause'));
const PAUSE_LIMIT_MS = Number(process.env.CLONER_PAUSE_LIMIT_SECONDS || 1800) * 1000;

/** Called from the progress reporter: holds the job here while it is paused. */
export function pausePoint() {
  if (!paused()) return;
  emit({ state: 'paused' });
  const lock = new Int32Array(new SharedArrayBuffer(4));
  const start = Date.now();
  while (paused()) {
    if (Date.now() - start > PAUSE_LIMIT_MS) {
      throw fail(CODES.pauseTimeout, 'The clone was paused for too long, so it was stopped. Start it again.');
    }
    Atomics.wait(lock, 0, 0, 500);
  }
  emit({ state: 'running' });
}

function readCommands() {
  const dir = path.join(controlDir(), 'inbox');
  let names = [];
  try { names = fs.readdirSync(dir).sort(); } catch { return []; }
  const commands = [];
  for (const name of names.slice(0, 40)) {
    const file = path.join(dir, name);
    try { commands.push(JSON.parse(fs.readFileSync(file, 'utf8'))); } catch { /* half-written */ }
    fs.rmSync(file, { force: true });
  }
  return commands;
}

async function apply(page, cmd, viewport) {
  const x = Math.max(0, Math.min(viewport.width, Number(cmd.x) || 0));
  const y = Math.max(0, Math.min(viewport.height, Number(cmd.y) || 0));
  if (cmd.type === 'click') await page.mouse.click(x, y);
  else if (cmd.type === 'hold') {
    // The person pressed and held; replay it for as long as they held it.
    await page.mouse.move(x, y);
    await page.mouse.down();
    await sleep(Math.max(0, Math.min(15000, Number(cmd.ms) || 0)));
    await page.mouse.up();
  } else if (cmd.type === 'move') await page.mouse.move(x, y);
  else if (cmd.type === 'scroll') await page.mouse.wheel({ deltaY: Math.max(-2000, Math.min(2000, Number(cmd.dy) || 0)) });
  else if (cmd.type === 'type' && typeof cmd.text === 'string') await page.keyboard.type(cmd.text.slice(0, 200), { delay: 30 });
  else if (cmd.type === 'key' && /^(Enter|Tab|Backspace|Delete|Escape|Space|Home|End|PageUp|PageDown|Arrow(Up|Down|Left|Right))$/.test(cmd.key || '')) {
    await page.keyboard.press(cmd.key === 'Space' ? 'Space' : cmd.key);
  }
}

const writeState = (state) => fs.writeFileSync(path.join(controlDir(), 'state.json'), JSON.stringify(state));

const MAX_TOTAL_MS = Number(process.env.CHALLENGE_MAX_TOTAL_SECONDS || 1800) * 1000;
const UNSUPPORTED = /browser (is )?(not supported|unsupported)|unsupported browser|update your browser|upgrade your browser|enable javascript/i;
const DENIED = /access denied|forbidden|you (have been|are) blocked|has been blocked|not authorized/i;

/** Why a page that is not the website is not the website: names the failure for the report. */
export function classifyBlock(text, status = 0) {
  if (UNSUPPORTED.test(text)) return CODES.unsupported;
  if ([401, 403, 429, 503].includes(status) || DENIED.test(text)) return CODES.denied;
  return CODES.blocked;
}

/**
 * Hold the job until a person has completed the check in the live view.
 * Two separate clocks: waiting for the person to confirm permission and open the view
 * (CHALLENGE_CONFIRM_TIMEOUT_SECONDS), then the check itself, which only starts counting
 * once the live view has actually loaded in their browser (the `ready` flag).
 * `stillBlocked(page)` says whether the check is still showing.
 */
export async function waitForHuman(page, { stillBlocked, url, timeoutMs, reason = 'challenge' }) {
  const dir = controlDir();
  const limit = timeoutMs || Number(process.env.CHALLENGE_TIMEOUT_SECONDS || 300) * 1000;
  const confirmLimit = Number(process.env.CHALLENGE_CONFIRM_TIMEOUT_SECONDS || 600) * 1000;
  const extendBy = Number(process.env.CHALLENGE_EXTEND_SECONDS || 300) * 1000;
  const viewport = page.viewport() || { width: 1440, height: 900 };
  const exists = (name) => fs.existsSync(path.join(dir, name));
  const started = Date.now();
  let deadline = null; // set when the live view is ready
  let confirmDeadline = started + confirmLimit;
  let clear = 0;
  let last = Date.now();
  let lastLog = 0;
  const browser = page.browser();
  let gone = false;
  const stats = { applied: 0, failed: 0, siteMessage: '' };
  browser.on('disconnected', () => { gone = true; vlog('browser-disconnected'); });
  page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) vlog('navigated', { url: frame.url() }); });
  page.on('requestfailed', (req) => { if (req.isNavigationRequest()) vlog('navigation-failed', { url: req.url(), error: req.failure()?.errorText }); });

  const snapshot = (extra = {}) => ({
    state: 'challenge', reason, url, viewport, deadline, confirmDeadline,
    authorized: exists('authorized'), ready: exists('ready'), paused: paused(), extendSeconds: extendBy / 1000,
    heartbeat: Date.now(), inputs: stats.applied, inputFailures: stats.failed, siteMessage: stats.siteMessage, ...extra,
  });
  vlog('challenge-detected', { url, reason, timeoutSeconds: limit / 1000, confirmSeconds: confirmLimit / 1000 });
  writeState(snapshot());
  emit({ state: 'challenge', reason, url, stage: 'Waiting for a person to complete the "are you human?" check' });
  await page.bringToFront().catch(() => {});

  while (true) {
    const now = Date.now();
    if (gone || !browser.isConnected()) {
      throw fail(CODES.disconnected, 'The cloner\'s browser closed while waiting for the check, so the site was not cloned. Start it again.');
    }
    if (paused()) {
      // The clocks stop while the job is paused.
      const spent = now - last;
      if (deadline) deadline += spent;
      confirmDeadline += spent;
      last = now;
      writeState(snapshot());
      await sleep(500);
      continue;
    }
    last = now;
    if (exists('cancel')) throw fail(CODES.cancelled, 'The check was cancelled, so the site was not cloned.');

    const authorized = exists('authorized');
    const ready = authorized && exists('ready');
    if (ready && !deadline) {
      deadline = now + limit;
      vlog('countdown-started', { seconds: limit / 1000 });
    }
    if (!authorized && now > confirmDeadline) {
      vlog('failed', { code: CODES.unauthorized });
      throw fail(CODES.unauthorized, 'Nobody confirmed permission to clone this site, so the check was not shown and the site was not cloned.');
    }
    if (authorized && !ready && now > confirmDeadline + limit) {
      throw fail(CODES.disconnected, 'The live view never opened in your browser (connection lost?), so the check could not be completed.');
    }
    if (deadline && now > deadline) {
      vlog('failed', { code: CODES.timeout });
      throw fail(CODES.timeout, `The "are you human?" check was not completed in time (${limit >= 120000 ? `${Math.round(limit / 60000)} minutes` : `${Math.round(limit / 1000)} seconds`}), so the site was not cloned.`);
    }

    if (authorized) {
      for (const cmd of readCommands()) {
        if (cmd.type === 'extend') {
          // The real backend deadline, capped so a job cannot be held open for ever.
          const cap = started + MAX_TOTAL_MS + limit;
          if (deadline) deadline = Math.min(deadline + extendBy, cap);
          vlog('extended', { deadline });
        } else {
          const ok = await within(apply(page, cmd, viewport), cmd.type === 'hold' ? 20000 : 6000).then(() => true).catch((e) => { vlog('input-failed', { type: cmd.type, error: e.message }); return false; });
          if (ok) stats.applied += 1; else stats.failed += 1;
          if (ok && (cmd.type === 'hold' || cmd.type === 'click')) {
            // What did the site say to that press? Tells "our input did not work" from "the site rejected it".
            await sleep(1800);
            const say = await within(page.evaluate(() => (document.body?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 300))).catch(() => '');
            const rejected = /try again|not (a )?human|failed|denied|blocked|unable to verify/i.test(say);
            stats.siteMessage = say.slice(0, 160);
            vlog(rejected ? 'site-rejected-input' : 'input-applied', { type: cmd.type, held: cmd.ms, pageSays: say.slice(0, 160) });
          } else if (ok) vlog('input-applied', { type: cmd.type });
        }
      }
      await within(page.screenshot({ path: path.join(dir, 'live.jpg'), type: 'jpeg', quality: 55 })).catch(() => {});
    }
    writeState(snapshot({ url: page.url() || url }));

    const seen = await within(page.evaluate(() => ({ title: document.title, text: (document.body?.innerText || '').trim().slice(0, 1500) }))).catch(() => null);
    if (seen && UNSUPPORTED.test(seen.text) && seen.text.length < 700) {
      vlog('failed', { code: CODES.unsupported, text: seen.text.slice(0, 200) });
      throw fail(CODES.unsupported, 'The website says this browser is not supported, so it was not cloned.');
    }
    const blocked = await within(stillBlocked(page)).catch(() => null);
    if (now - lastLog > 15000) { lastLog = now; vlog('waiting', { blocked, url: page.url(), authorized, ready, secondsLeft: deadline ? Math.round((deadline - now) / 1000) : null }); }
    clear = blocked === false ? clear + 1 : 0; // count only successful reads
    if (clear >= 2) {
      vlog('check-cleared', { after: Math.round((Date.now() - started) / 1000) });
      fs.rmSync(path.join(dir, 'live.jpg'), { force: true });
      writeState({ state: 'running' });
      emit({ state: 'running', stage: 'Check completed, continuing' });
      return;
    }
    await sleep(authorized ? 700 : 1500);
  }
}
