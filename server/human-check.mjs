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
  else if (cmd.type === 'move') await page.mouse.move(x, y);
  else if (cmd.type === 'scroll') await page.mouse.wheel({ deltaY: Math.max(-2000, Math.min(2000, Number(cmd.dy) || 0)) });
  else if (cmd.type === 'type' && typeof cmd.text === 'string') await page.keyboard.type(cmd.text.slice(0, 200), { delay: 30 });
  else if (cmd.type === 'key' && /^(Enter|Tab|Backspace|Escape|Space|Arrow(Up|Down|Left|Right))$/.test(cmd.key || '')) {
    await page.keyboard.press(cmd.key === 'Space' ? 'Space' : cmd.key);
  }
}

const writeState = (state) => fs.writeFileSync(path.join(controlDir(), 'state.json'), JSON.stringify(state));

/**
 * Hold the job until a person has completed the check in the live browser.
 * `stillBlocked(page)` says whether the check is still showing.
 */
export async function waitForHuman(page, { stillBlocked, url, timeoutMs, reason = 'challenge' }) {
  const dir = controlDir();
  const limit = timeoutMs || Number(process.env.CHALLENGE_TIMEOUT_SECONDS || 300) * 1000;
  const viewport = page.viewport() || { width: 1440, height: 900 };
  let deadline = Date.now() + limit;
  let clear = 0;
  let last = Date.now();
  const snapshot = (extra = {}) => ({
    state: 'challenge', reason, url, viewport, deadline,
    authorized: fs.existsSync(path.join(dir, 'authorized')), paused: paused(), ...extra,
  });
  writeState(snapshot());
  emit({ state: 'challenge', reason, url, deadline, stage: 'Waiting for a person to complete the "are you human?" check' });
  await page.bringToFront().catch(() => {});

  while (true) {
    const now = Date.now();
    if (paused()) {
      deadline += now - last; // the clock stops while the job is paused
      last = now;
      writeState(snapshot());
      await sleep(500);
      continue;
    }
    last = now;
    if (fs.existsSync(path.join(dir, 'cancel'))) throw fail(CODES.cancelled, 'The check was cancelled, so the site was not cloned.');
    if (now > deadline) {
      const authorized = fs.existsSync(path.join(dir, 'authorized'));
      throw authorized
        ? fail(CODES.timeout, `The "are you human?" check was not completed in time (${limit >= 120000 ? `${Math.round(limit / 60000)} minutes` : `${Math.round(limit / 1000)} seconds`}), so the site was not cloned.`)
        : fail(CODES.unauthorized, 'Nobody confirmed permission to clone this site, so the check was not shown and the site was not cloned.');
    }

    const authorized = fs.existsSync(path.join(dir, 'authorized'));
    if (authorized) {
      for (const cmd of readCommands()) {
        if (cmd.type === 'extend') deadline += 300000;
        else await within(apply(page, cmd, viewport)).catch(() => {});
      }
      await within(page.screenshot({ path: path.join(dir, 'live.jpg'), type: 'jpeg', quality: 55 })).catch(() => {});
    }
    writeState(snapshot({ authorized, url: page.url() || url }));

    const blocked = await within(stillBlocked(page)).catch(() => null);
    clear = blocked === false ? clear + 1 : 0; // count only successful reads
    if (clear >= 2) {
      fs.rmSync(path.join(dir, 'live.jpg'), { force: true });
      writeState({ state: 'running' });
      emit({ state: 'running', stage: 'Check completed, continuing' });
      return;
    }
    await sleep(authorized ? 700 : 1500);
  }
}
