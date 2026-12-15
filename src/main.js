import { renderAccountMenu } from './auth.js';
import { bindDownloadLinks } from './github-status.js';
import { API } from './api.js';
import { loadLibrary } from './clone-library.js';
import { askNotificationPermission, bindPause, blockedHelp, failureText, renderHuman, stopHuman, syncPauseButton } from './human-check.js';

renderAccountMenu(document.querySelector('.app-nav-links'));

const form = document.getElementById('cloneForm');
const cloneBtn = document.getElementById('cloneBtn');
const cloneMode = document.getElementById('cloneMode');
const cloneModeHelp = document.getElementById('cloneModeHelp');
const progressSection = document.getElementById('progressSection');
const progressBar = document.getElementById('progressBar');
const progressText = document.getElementById('progressText');
const errorAlert = document.getElementById('errorAlert');
const errorMessage = document.getElementById('errorMessage');
const successSection = document.getElementById('successSection');
const brandSelect = document.getElementById('brandSelect');
const applyBrandBtn = document.getElementById('applyBrandBtn');
const brandStatus = document.getElementById('brandStatus');
let clonedFolder = '';

const MODE_HELP = {
  landing: 'Clones only the page at the URL you entered, including its HTML, CSS, JavaScript, images, and fonts.',
  website: 'Clones the complete website: every page found on the site, plus HTML, CSS, JavaScript, images, and fonts. This can take a few minutes.',
};

function updateModeHelp() {
  if (!cloneModeHelp || !cloneMode) return;
  cloneModeHelp.textContent = MODE_HELP[cloneMode.value] || MODE_HELP.landing;
}

cloneMode?.addEventListener('change', updateModeHelp);
updateModeHelp();
let brandList = [];
let brandsFor = null;

/** The brands of the entity that owns `folder` (an entity never sees another entity's brands). */
async function loadBrands(folder) {
  if (!brandSelect || !folder || brandsFor === folder) return;
  brandsFor = folder;
  brandSelect.innerHTML = '<option value="">Loading brands…</option>';
  brandSelect.disabled = true;
  renderBrandPreview();
  try {
    const res = await fetch(`${API.brands}?folder=${encodeURIComponent(folder)}`);
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Could not load brands.');
    brandList = data.brands || [];
    brandSelect.innerHTML = brandList.length
      ? '<option value="">Choose a brand…</option>'
      : '<option value="">No brands for this entity yet</option>';
    for (const brand of brandList) {
      const option = document.createElement('option');
      option.value = brand.id;
      option.textContent = brand.domain && brand.domain !== brand.name ? `${brand.name} — ${brand.domain}` : brand.name;
      if (!brand.usable) {
        option.disabled = true;
        option.textContent += ' (no details yet)';
      }
      brandSelect.appendChild(option);
    }
    brandSelect.disabled = !brandList.length;
    if (brandStatus) brandStatus.textContent = '';
  } catch (err) {
    brandsFor = null;
    brandSelect.innerHTML = '<option value="">Choose a brand…</option>';
    if (brandStatus) brandStatus.textContent = err.message || 'Could not load brands.';
  }
}

/** Logo and contact details of the chosen brand, so it's clear what will go in. */
function renderBrandPreview() {
  let box = document.getElementById('brandPreview');
  if (!box && brandSelect) {
    box = document.createElement('div');
    box.id = 'brandPreview';
    box.className = 'brand-preview d-none';
    brandSelect.after(box);
  }
  const brand = brandList.find((b) => b.id === brandSelect?.value);
  if (!box) return;
  if (!brand) {
    box.className = 'brand-preview d-none';
    box.innerHTML = '';
    return;
  }
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const details = [brand.phone, brand.email, brand.address].filter(Boolean).map(esc).join(' · ');
  box.className = 'brand-preview';
  box.innerHTML = `
    ${brand.logoUrl ? `<span class="brand-preview-logo"><img src="${esc(brand.logoUrl)}" alt="${esc(brand.name)} logo" /></span>` : ''}
    <span class="brand-preview-text"><strong>${esc(brand.name)}</strong>
      ${details ? `<small>${details}</small>` : ''}
      <small>${brand.portfolioCount ? `${brand.portfolioCount} portfolio images` : 'No portfolio images: portfolio pictures stay as they are'}</small>
    </span>`;
}

brandSelect?.addEventListener('change', () => {
  if (applyBrandBtn) applyBrandBtn.disabled = !brandSelect.value;
  if (brandStatus) brandStatus.textContent = '';
  renderBrandPreview();
});

applyBrandBtn?.addEventListener('click', async () => {
  const brand = brandSelect.value;
  if (!brand || !clonedFolder) return;
  applyBrandBtn.disabled = true;
  applyBrandBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Applying...';
  brandStatus.className = 'small mt-2 text-muted';
  brandStatus.textContent = 'Replacing logo, portfolio, and brand details...';
  try {
    const res = await fetch(API.applyBrand, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folder: clonedFolder, brand }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Could not apply this brand.');
    brandStatus.className = 'small mt-2 text-success';
    brandStatus.textContent = `Applied ${data.brand}. Updated ${data.pagesUpdated} page${data.pagesUpdated === 1 ? '' : 's'}, ${data.logosReplaced} logo${data.logosReplaced === 1 ? '' : 's'} and ${data.portfolioImages} portfolio image${data.portfolioImages === 1 ? '' : 's'}${data.profileSwap ? `, and swapped ${data.profileSwap.from}'s details in ${data.profileSwap.filesChanged} file${data.profileSwap.filesChanged === 1 ? '' : 's'}` : ''}. Every image kept its original size.`;
  } catch (err) {
    brandStatus.className = 'small mt-2 text-danger';
    brandStatus.textContent = err.message;
  } finally {
    applyBrandBtn.disabled = !brandSelect.value;
    applyBrandBtn.textContent = 'Apply brand';
  }
});

function hideAll() {
  errorAlert.classList.add('d-none');
  successSection.classList.add('d-none');
  progressSection.classList.add('d-none');
}

function showError(msg) {
  hideAll();
  document.querySelectorAll('.blocked-help').forEach((el) => el.remove());
  errorMessage.textContent = msg;
  errorAlert.classList.remove('d-none');
}

const cancelBtn = document.getElementById('cancelCloneBtn');
const jobsWrap = document.getElementById('cloneJobsWrap');
const jobList = document.getElementById('cloneJobList');
let activeJobId = null;
let jobsTimer = null;

const STATUS_LABELS = { queued: 'Queued', running: 'Cloning', paused: 'Paused', needs_human: 'Needs you', succeeded: 'Done', failed: 'Failed', cancelled: 'Cancelled' };
const IN_PROGRESS = ['queued', 'running', 'paused', 'needs_human'];
const pauseBtn = document.getElementById('pauseCloneBtn');
bindPause(pauseBtn, () => activeJobId);

function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

async function getJson(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function resetCloneButton() {
  cloneBtn.disabled = false;
  cloneBtn.innerHTML = '<i class="bi bi-download me-2"></i>Clone Website';
}

function showProgress(job) {
  progressSection.classList.remove('d-none');
  progressBar.style.width = `${Math.max(3, job.progress)}%`;
  let host = '';
  try { host = job.url ? `${new URL(job.url).hostname}: ` : ''; } catch { /* keep blank */ }
  progressText.textContent = job.status === 'queued'
    ? `${host}Waiting for a free slot…`
    : job.status === 'paused' ? `${host}Paused at ${job.progress}%`
    : job.status === 'needs_human' ? `${host}Waiting for you to complete the check`
    : `${host}${job.stage}… ${job.progress}%`;
  syncPauseButton(pauseBtn, job);
  renderHuman(job, progressSection.querySelector('.progress'));
}

function renderChecks(validation) {
  const box = document.getElementById('resultChecks');
  if (!validation || validation.total === null || validation.total === undefined) {
    box.classList.add('d-none');
    return;
  }
  const sev = validation.bySeverity || {};
  const serious = (sev.critical || 0) + (sev.high || 0);
  box.className = `clone-checks ${serious ? 'warn' : 'ok'}`;
  box.innerHTML = serious
    ? `<i class="bi bi-exclamation-triangle me-1"></i><strong>Check found ${serious} important issue${serious === 1 ? '' : 's'}</strong> (${validation.total} in total across ${validation.pagesChecked} page${validation.pagesChecked === 1 ? '' : 's'}). Open the editor and run the AI audit to fix them.`
    : `<i class="bi bi-check2-circle me-1"></i>Checked ${validation.pagesChecked} page${validation.pagesChecked === 1 ? '' : 's'}: no important issues${validation.total ? ` (${validation.total} minor)` : ''}.`;
}

/** Broken images the cloner couldn't download again: they must be replaced before a GitHub push. */
function renderMissing(assets) {
  const checks = document.getElementById('resultChecks');
  let box = document.getElementById('resultMissing');
  if (!box && checks) {
    box = document.createElement('div');
    box.id = 'resultMissing';
    checks.after(box);
  }
  if (!box) return;
  const missing = assets?.missing || 0;
  const recovered = assets?.recovered || 0;
  const aiFilled = assets?.aiFilled || 0;
  const aiNote = aiFilled ? ` ${aiFilled} missing image${aiFilled === 1 ? ' was' : 's were'} replaced with related AI images; check them in the editor.` : '';
  if (!missing && !recovered && !aiFilled) {
    box.className = 'd-none';
    return;
  }
  box.className = `clone-checks ${missing ? 'warn' : 'ok'}`;
  const why = assets?.aiError ? ` AI images could not be created: ${String(assets.aiError).replace(/[<>&]/g, '')}` : '';
  box.innerHTML = missing
    ? `<i class="bi bi-image me-1"></i><strong>Some images are missing:</strong> ${missing} image${missing === 1 ? '' : 's'} couldn't be downloaded${recovered ? ` (${recovered} other broken file${recovered === 1 ? ' was' : 's were'} fixed)` : ''}. Replace them in the editor before pushing to GitHub.${aiNote}${why}`
    : `<i class="bi bi-check2-circle me-1"></i>${recovered ? `Fixed ${recovered} broken image${recovered === 1 ? '' : 's'} or file${recovered === 1 ? '' : 's'} by downloading them again.` : ''}${aiNote}`;
}

const RESTRICTED_LABELS = {
  'sign-in': 'a sign-in',
  captcha: 'a CAPTCHA / bot check',
  paywall: 'a paywall',
  'age-gate': 'an age check',
  forbidden: 'access permission (HTTP 403)',
  'bot-check': 'the site\'s bot protection on some pages',
};

function renderAccess(access) {
  const box = document.getElementById('resultAccess');
  const items = [];
  if (access?.dismissed?.length) {
    const kinds = [...new Set(access.dismissed.filter((d) => d.kind !== 'backdrop').map((d) => d.kind.replace(/-/g, ' ')))];
    if (kinds.length) items.push(`Closed ${kinds.join(', ')} popup${kinds.length === 1 ? '' : 's'} so the page underneath was captured. The site's own popup code is kept in the clone.`);
  }
  if (access?.permissions?.length) items.push(`Denied browser permission requests: ${access.permissions.join(', ')}.`);
  if (access?.dialogs?.length) items.push(`Dismissed ${access.dialogs.length} browser dialog${access.dialogs.length === 1 ? '' : 's'} (alert / confirm).`);
  if (access?.popupWindows) items.push(`Closed ${access.popupWindows} pop-up window${access.popupWindows === 1 ? '' : 's'}.`);
  const restricted = (access?.restricted || []).map((r) => RESTRICTED_LABELS[r.kind] || r.kind);
  if (restricted.length) {
    items.push(access.session
      ? `The site still asked for ${restricted.join(' and ')} with your session. Check the session cookies are current.`
      : `Part of this site needs ${restricted.join(' and ')}. It was not bypassed. To include it, clone again with your signed-in session.`);
  }
  box.classList.toggle('d-none', !items.length);
  box.classList.toggle('warn', restricted.length > 0);
  box.innerHTML = items.length ? `<i class="bi bi-shield-check me-1"></i><strong>Popups and access</strong><ul>${items.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>` : '';
}

const SHOT_LABELS = { desktop: 'desktop', tablet: 'tablet', mobile: 'mobile', 'desktop-popup': 'with popup' };

function renderShots(shots = {}) {
  const box = document.getElementById('resultShots');
  const devices = ['desktop-popup', 'desktop', 'tablet', 'mobile'].filter((d) => shots[d]);
  box.classList.toggle('d-none', !devices.length);
  box.innerHTML = devices.length
    ? `<div class="clone-shots-title">Original site on each device</div><div class="clone-shots-row">${devices.map((d) => `
        <a href="${shots[d]}" target="_blank" rel="noopener" class="clone-shot clone-shot-${d}">
          <img src="${shots[d]}" alt="${SHOT_LABELS[d]} screenshot" loading="lazy" /><span>${SHOT_LABELS[d]}</span>
        </a>`).join('')}</div>`
    : '';
}

function showResult(job) {
  const data = job.result || {};
  progressSection.classList.add('d-none');
  successSection.classList.remove('d-none');
  document.getElementById('resultUrl').textContent = data.url || job.url;
  document.getElementById('resultFolder').textContent = data.folder || job.folder;
  document.getElementById('resultPages').textContent = data.pagesCloned || 1;
  document.getElementById('resultFiles').textContent = data.filesDownloaded ?? '—';
  document.getElementById('resultSize').textContent = data.totalSize || '—';
  document.getElementById('previewBtn').href = data.previewUrl || `/cloned/${job.folder}/index.html`;
  document.getElementById('downloadBtn').dataset.githubPush = job.folder;
  document.getElementById('editPreviewBtn').href = `/editor.html?folder=${encodeURIComponent(job.folder)}`;
  clonedFolder = job.folder;
  if (brandStatus) brandStatus.textContent = '';
  if (applyBrandBtn) applyBrandBtn.disabled = true;
  renderChecks(data.validation);
  renderMissing(data.assets);
  renderAccess(data.access);
  renderShots(job.screenshots);
  loadBrands(job.folder);
  loadLibrary();
}

// The panel above follows one clone; every clone (several can run at once) is in
// the jobs list below with its own progress bar. The form stays usable throughout.
async function watchJob(id) {
  activeJobId = id;
  hideAll();
  while (activeJobId === id) {
    let job;
    try {
      ({ job } = await getJson(API.cloneJob(id)));
    } catch (err) {
      showError(err.message);
      break;
    }
    if (job.status === 'succeeded') { stopHuman(); showResult(job); break; }
    if (job.status === 'failed') {
      stopHuman();
      showError(failureText(job));
      const help = blockedHelp(job);
      if (help) errorMessage.insertAdjacentHTML('afterend', help);
      break;
    }
    if (job.status === 'cancelled') { stopHuman(); showError('Clone cancelled.'); break; }
    showProgress(job);
    await new Promise((resolve) => setTimeout(resolve, 1200));
  }
  if (activeJobId === id) activeJobId = null;
  loadJobs();
}

cancelBtn?.addEventListener('click', async () => {
  if (!activeJobId) return;
  cancelBtn.disabled = true;
  try {
    await getJson(API.cancelCloneJob(activeJobId), { method: 'POST' });
    progressText.textContent = 'Cancelling…';
  } catch (err) {
    progressText.textContent = err.message;
  } finally {
    cancelBtn.disabled = false;
  }
});

function jobRow(job) {
  const when = new Date(job.createdAt).toLocaleString();
  const running = IN_PROGRESS.includes(job.status);
  const thumbs = Object.entries(job.screenshots || {}).map(([d, url]) =>
    `<img src="${url}" alt="${d}" title="${d}" class="job-thumb job-thumb-${d}" loading="lazy" />`).join('');
  const open = job.status === 'succeeded'
    ? `<a class="btn btn-sm btn-ghost" href="/editor.html?folder=${encodeURIComponent(job.folder)}"><i class="bi bi-pencil-square me-1"></i>Edit</a>`
    : running ? `<button type="button" class="btn btn-sm btn-ghost" data-watch="${job.id}">Show progress</button>` : '';
  return `
    <div class="job-row">
      <div class="job-main">
        <div class="job-top">
          <span class="job-status job-${job.status}">${STATUS_LABELS[job.status] || job.status}</span>
          <span class="job-url" title="${escapeHtml(job.url)}">${escapeHtml(job.url)}</span>
        </div>
        <div class="job-meta">${escapeHtml(job.folder)} · ${escapeHtml(job.userEmail || '')} · ${when}${job.result?.access?.restricted?.length ? ' · <span class="text-warning-emphasis">some content needs access</span>' : ''}${running ? ` · ${escapeHtml(job.stage)} ${job.progress}%` : ''}${job.status === 'failed' && job.error ? ` · ${escapeHtml(job.failure ? failureText(job) : job.error)}` : ''}</div>
        ${running ? `<div class="progress job-progress"><div class="progress-bar" style="width:${Math.max(3, job.progress)}%"></div></div>` : ''}
      </div>
      <div class="job-thumbs">${thumbs}</div>
      <div class="job-actions">${open}</div>
    </div>`;
}

let runningJobCount = 0;

async function loadJobs() {
  clearTimeout(jobsTimer);
  try {
    const { jobs } = await getJson(API.cloneJobs);
    // Only clones in progress are listed; finished sites appear under My Sites.
    const running = jobs.filter((j) => IN_PROGRESS.includes(j.status));
    jobsWrap.classList.toggle('d-none', !running.length);
    jobList.innerHTML = running.map(jobRow).join('');
    if (running.length < runningJobCount) loadLibrary();
    runningJobCount = running.length;
    if (running.length) jobsTimer = setTimeout(loadJobs, 2000);
    return jobs;
  } catch {
    return [];
  }
}

jobList?.addEventListener('click', (event) => {
  const watch = event.target.closest('[data-watch]');
  if (watch) {
    watchJob(Number(watch.dataset.watch));
    form.scrollIntoView({ behavior: 'smooth' });
  }
});

/* The folder name is also the GitHub repo name, and an existing repo is never reused. */
const folderInput = document.getElementById('folderName');
const folderError = document.getElementById('folderNameError');
let folderTaken = '';
let folderCheckTimer;

function setFolderError(message) {
  folderTaken = message;
  folderInput?.classList.toggle('is-invalid', Boolean(message));
  if (folderError) {
    folderError.textContent = message;
    folderError.hidden = !message;
  }
}

async function checkFolderName() {
  const name = folderInput?.value.trim() || '';
  if (!name) { setFolderError(''); return; }
  try {
    const res = await fetch(`${API.githubName}?name=${encodeURIComponent(name)}`);
    const data = await res.json();
    if ((folderInput?.value.trim() || '') !== name) return; // typed on meanwhile
    setFolderError(data.taken
      ? `A GitHub repository named "${data.repo.split('/').pop()}" already exists (${data.repo}). Choose another folder name.`
      : '');
  } catch {
    setFolderError('');
  }
}

folderInput?.addEventListener('input', () => {
  clearTimeout(folderCheckTimer);
  setFolderError('');
  folderCheckTimer = setTimeout(checkFolderName, 500);
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAll();
  const url = document.getElementById('websiteUrl').value.trim();
  const folderName = document.getElementById('folderName').value.trim();
  if (folderTaken) {
    showError(folderTaken);
    folderInput?.focus();
    return;
  }
  const sessionField = document.getElementById('sessionCookies');
  const sessionCookies = sessionField?.value.trim() || '';
  const headerName = document.getElementById('accessHeaderName')?.value.trim() || '';
  const headerValue = document.getElementById('accessHeaderValue')?.value || '';
  if (!url) {
    showError('Please enter a valid website URL.');
    return;
  }
  askNotificationPermission();
  cloneBtn.disabled = true;
  cloneBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Starting...';
  showProgress({ status: 'queued', progress: 0, stage: 'Starting', url });
  try {
    const { job } = await getJson(API.cloneJobs, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, folderName, mode: cloneMode?.value || 'website', ...(sessionCookies ? { sessionCookies } : {}), ...(headerName && headerValue ? { accessHeaders: { [headerName]: headerValue } } : {}) }),
    });
    if (sessionField) sessionField.value = ''; // don't keep it on screen
    const hv = document.getElementById('accessHeaderValue');
    if (hv) hv.value = '';
    // Ready for the next site straight away; this one keeps running in the background.
    document.getElementById('websiteUrl').value = '';
    document.getElementById('folderName').value = '';
    setFolderError('');
    loadJobs();
    watchJob(job.id);
  } catch (err) {
    showError(err.message === 'Failed to fetch'
      ? 'Could not connect to the server. Make sure the backend is running and try again.'
      : err.message);
  } finally {
    resetCloneButton();
  }
});

// Pick up a clone that is still running from an earlier visit.
loadJobs().then((jobs) => {
  const running = jobs.find((j) => IN_PROGRESS.includes(j.status));
  if (running && !activeJobId) watchJob(running.id);
});

// Downloads also push the project to GitHub; show that push's progress.
bindDownloadLinks();

document.addEventListener('click', (event) => {
  const copy = event.target.closest('[data-copy-letter]');
  if (!copy) return;
  const text = copy.closest('.blocked-help')?.querySelector('textarea')?.value || '';
  navigator.clipboard?.writeText(text).then(() => { copy.textContent = 'Copied'; });
});

/* Import a saved copy of a site (for sites that do not allow cloning). */
document.getElementById('importBtn')?.addEventListener('click', async () => {
  const file = document.getElementById('importFile')?.files?.[0];
  const msg = document.getElementById('importMsg');
  const folder = document.getElementById('importFolder')?.value.trim() || '';
  if (!file) { msg.textContent = 'Choose a .html or .zip file first.'; return; }
  const body = new FormData();
  body.append('file', file);
  body.append('folderName', folder);
  msg.textContent = 'Importing…';
  try {
    const res = await fetch('/api/import-site', { method: 'POST', body });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || data.error || `Import failed (${res.status})`);
    msg.innerHTML = `Imported as <strong>${escapeHtml(data.folder)}</strong>. <a href="/editor.html?folder=${encodeURIComponent(data.folder)}">Open in the editor</a>`;
    loadLibrary();
  } catch (err) {
    msg.textContent = err.message;
  }
});

/* AI Website Builder: describe a site, get a complete one. Runs as a background job like a clone. */
const buildForm = document.getElementById('buildForm');
const cloneFormEl = document.getElementById('cloneForm');
const importBoxEl = document.getElementById('importBox');
document.querySelectorAll('.mode-tab').forEach((tab) => tab.addEventListener('click', () => {
  const build = tab.dataset.mode === 'build';
  document.querySelectorAll('.mode-tab').forEach((t) => {
    t.classList.toggle('active', t === tab);
    t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
  });
  buildForm.classList.toggle('d-none', !build);
  cloneFormEl.classList.toggle('d-none', build);
  importBoxEl?.classList.toggle('d-none', build);
}));

buildForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAll();
  const btn = document.getElementById('buildBtn');
  const prompt = document.getElementById('buildPrompt').value.trim();
  const folderName = document.getElementById('buildFolder').value.trim();
  const designUrl = document.getElementById('buildDesignUrl').value.trim();
  const designFile = document.getElementById('buildDesignFile').files?.[0];
  const figmaToken = document.getElementById('buildFigmaToken').value.trim();
  if (!designUrl && !designFile && prompt.length < 15) { showError('Describe the website in a sentence or two, or add a design link or image.'); return; }
  if (designFile && designFile.size > 6 * 1024 * 1024) { showError('The design image is too large (limit 6 MB).'); return; }
  askNotificationPermission();
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Starting...';
  showProgress({ status: 'queued', progress: 0, stage: 'Starting', url: '' });
  try {
    const designImage = designFile ? await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read the design image.'));
      reader.readAsDataURL(designFile);
    }) : '';
    const { job } = await getJson(API.aiBuild, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt, folderName, pages: document.getElementById('buildPages').value,
        ...(designUrl ? { designUrl } : {}), ...(designImage ? { designImage } : {}), ...(figmaToken ? { figmaToken } : {}),
      }),
    });
    document.getElementById('buildFigmaToken').value = ''; // don't keep it on screen
    document.getElementById('buildDesignUrl').value = '';
    document.getElementById('buildDesignFile').value = '';
    document.getElementById('buildPrompt').value = '';
    document.getElementById('buildFolder').value = '';
    loadJobs();
    watchJob(job.id);
  } catch (err) {
    showError(err.message === 'Failed to fetch' ? 'Could not connect to the server. Make sure the backend is running and try again.' : err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-stars me-2"></i>Build with AI';
  }
});
