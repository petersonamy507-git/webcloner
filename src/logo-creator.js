/** AI Logo Creator: describe the brand, get logo options, apply one across the whole site. */
import { API } from './api.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initLogoCreator({ folder, pageSelect, loadPreview, getPage, showSaveToast }) {
  const html = `
  <div class="modal fade" id="logoCreatorModal" tabindex="-1">
    <div class="modal-dialog modal-lg modal-dialog-scrollable">
      <div class="modal-content bg-dark text-white border-secondary">
        <div class="modal-header border-secondary">
          <h5 class="modal-title"><i class="bi bi-palette me-2"></i>AI Logo Creator</h5>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
          <div class="row g-2 mb-3">
            <div class="col-md-6"><label class="form-label small">Brand name</label>
              <input id="logoName" class="form-control form-control-sm" maxlength="60" placeholder="e.g. Bright Pages"></div>
            <div class="col-md-6"><label class="form-label small">Style</label>
              <select id="logoStyle" class="form-select form-select-sm">
                <option value="modern">Modern &amp; minimal</option><option value="playful">Playful</option>
                <option value="elegant">Elegant &amp; premium</option><option value="bold">Bold</option>
                <option value="tech">Tech</option><option value="vintage">Vintage / emblem</option>
              </select></div>
            <div class="col-12"><label class="form-label small">What does the business do? (optional)</label>
              <input id="logoDesc" class="form-control form-control-sm" maxlength="300" placeholder="e.g. book publishing and ghostwriting for authors"></div>
            <div class="col-md-8"><label class="form-label small">Colours (optional)</label>
              <input id="logoColors" class="form-control form-control-sm" maxlength="100" placeholder="e.g. navy blue and gold"></div>
            <div class="col-md-4 d-flex align-items-end">
              <div class="form-check"><input class="form-check-input" type="checkbox" id="logoIconOnly"><label class="form-check-label small" for="logoIconOnly">Icon only (no text)</label></div>
              </div>
            <div class="col-12"><div class="form-check"><input class="form-check-input" type="checkbox" id="logoMatchSize" checked><label class="form-check-label small" for="logoMatchSize">Match the current logo's size and shape</label></div></div>
          </div>
          <div id="logoStatus" class="small mb-2"></div>
          <div id="logoResults" class="row g-2"></div>
        </div>
        <div class="modal-footer border-secondary">
          <button type="button" class="btn btn-info text-dark btn-sm fw-semibold" id="logoGenerateBtn"><i class="bi bi-stars me-1"></i>Generate logos</button>
        </div>
      </div>
    </div>
  </div>`;

  const status = (msg, kind = 'secondary') => {
    const el = document.getElementById('logoStatus');
    el.className = `small mb-2 text-${kind}`;
    el.innerHTML = msg;
  };

  async function generate() {
    const name = document.getElementById('logoName').value.trim();
    if (!name) { status('Enter the brand name first.', 'danger'); return; }
    const btn = document.getElementById('logoGenerateBtn');
    btn.disabled = true;
    document.getElementById('logoResults').innerHTML = '';
    status('<span class="spinner-border spinner-border-sm me-2"></span>Designing logos… this takes about 20–40 seconds.');
    try {
      const res = await fetch(API.generateLogos, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folder,
          name,
          style: document.getElementById('logoStyle').value,
          description: document.getElementById('logoDesc').value.trim(),
          colors: document.getElementById('logoColors').value.trim(),
          iconOnly: document.getElementById('logoIconOnly').checked,
          matchCurrent: document.getElementById('logoMatchSize').checked,
          count: 3,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.success === false) throw new Error(data.error || data.message || 'Logo generation failed');
      const logos = data.logos || data.data?.logos || [];
      document.getElementById('logoResults').innerHTML = logos.map((rel) => `
        <div class="col-md-4"><div class="card bg-white text-dark h-100">
          <img src="/cloned/${encodeURIComponent(folder)}/${rel}?t=${Date.now()}" class="card-img-top p-2" alt="Logo option">
          <div class="card-body p-2 d-grid gap-1">
            <button class="btn btn-sm btn-primary" data-use="${esc(rel)}">Use as site logo</button>
            <a class="btn btn-sm btn-outline-secondary" href="/cloned/${encodeURIComponent(folder)}/${rel}" download>Download</a>
          </div></div></div>`).join('');
      const m = data.matchedSize || data.data?.matchedSize;
      status(`${logos.length} option${logos.length === 1 ? '' : 's'} ready${m ? ` (sized to your current logo, ${m.width}×${m.height}px)` : ''}. Not happy? Change the style or details and generate again.`, 'success');
    } catch (err) {
      status(esc(err.message), 'danger');
    } finally {
      btn.disabled = false;
    }
  }

  async function useLogo(rel, button) {
    button.disabled = true;
    status('<span class="spinner-border spinner-border-sm me-2"></span>Replacing the logo across the site…');
    try {
      const res = await fetch(API.replaceLogos, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder, logoPath: rel, oldSrc: '' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not update the logo.');
      loadPreview?.(getPage?.() || pageSelect?.value || 'index.html');
      showSaveToast?.('Logo updated');
      status(`Logo updated in ${data.logosReplaced} place${data.logosReplaced === 1 ? '' : 's'} across ${data.pagesUpdated} page${data.pagesUpdated === 1 ? '' : 's'}.`, 'success');
    } catch (err) {
      status(esc(err.message), 'danger');
    } finally {
      button.disabled = false;
    }
  }

  let modalRef = null;
  function open({ description = '', autoGenerate = false } = {}) {
    const nameInput = document.getElementById('logoName');
    if (!nameInput.value) nameInput.value = (document.getElementById('projectName')?.textContent || '').replace(/[-_]+/g, ' ').trim();
    if (description) document.getElementById('logoDesc').value = description.slice(0, 300);
    modalRef.show();
    if (autoGenerate && nameInput.value.trim()) generate();
    else if (autoGenerate) { status('Enter the brand name, then press Generate.', 'danger'); nameInput.focus(); }
  }

  return {
    open,
    bind() {
      document.body.insertAdjacentHTML('beforeend', html);
      const modal = new bootstrap.Modal(document.getElementById('logoCreatorModal'));
      modalRef = modal;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'logoCreatorBtn';
      btn.className = 'btn btn-sm btn-outline-warning ms-2';
      btn.innerHTML = '<i class="bi bi-palette me-1"></i>AI Logo';
      btn.addEventListener('click', () => {
        const nameInput = document.getElementById('logoName');
        if (!nameInput.value) nameInput.value = (document.getElementById('projectName')?.textContent || '').replace(/[-_]+/g, ' ').trim();
        modal.show();
      });
      (pageSelect?.parentElement || document.body).appendChild(btn);
      document.getElementById('logoGenerateBtn').addEventListener('click', generate);
      document.getElementById('logoResults').addEventListener('click', (e) => {
        const b = e.target.closest('[data-use]');
        if (b) useLogo(b.dataset.use, b);
      });
    },
  };
}
