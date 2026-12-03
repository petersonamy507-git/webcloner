/** Re-crawl the original page, compare it with the clone, list what is missing and restore it. */
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initRecrawlCompare({ folder, pageSelect, loadPreview, getPage, showSaveToast }) {
  const html = `
  <div class="modal fade" id="recrawlModal" tabindex="-1">
    <div class="modal-dialog modal-lg modal-dialog-scrollable">
      <div class="modal-content bg-dark text-white border-secondary">
        <div class="modal-header border-secondary">
          <h5 class="modal-title"><i class="bi bi-arrow-repeat me-2"></i>Compare with original</h5>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body">
          <p class="small text-secondary mb-2">Re-crawls the original page in a real browser, compares it with this clone and lists sections and images the clone is missing.</p>
          <div id="recrawlResult" class="small"></div>
        </div>
        <div class="modal-footer border-secondary">
          <button type="button" class="btn btn-outline-light btn-sm" id="recrawlCompareBtn"><i class="bi bi-search me-1"></i>Compare</button>
          <button type="button" class="btn btn-info text-dark btn-sm fw-semibold" id="recrawlFixBtn"><i class="bi bi-magic me-1"></i>Restore missing</button>
        </div>
      </div>
    </div>
  </div>`;

  async function run(fix) {
    const out = document.getElementById('recrawlResult');
    const buttons = [...document.querySelectorAll('#recrawlCompareBtn, #recrawlFixBtn')];
    buttons.forEach((b) => { b.disabled = true; });
    out.innerHTML = `<div class="d-flex align-items-center gap-2"><div class="spinner-border spinner-border-sm"></div>${fix ? 'Restoring from the original…' : 'Crawling the original page…'}</div>`;
    try {
      const page = getPage?.() || pageSelect?.value || 'index.html';
      const res = await fetch('/api/recrawl-compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder, page, fix }),
      });
      const data = await res.json();
      if (!res.ok || data.success === false) throw new Error(data.error || data.message || 'Comparison failed');
      const r = data.data || data;
      const sections = (r.missingSections || []).map((s) => `<li><strong>${esc(s.heading || s.tag)}</strong> <span class="text-secondary">(${s.images} image${s.images === 1 ? '' : 's'}, ${s.textLength} chars)</span></li>`).join('');
      const images = (r.missingImages || []).map((i) => `<li class="text-break">${esc(i.src)} <span class="text-secondary">in ${esc(i.section)}</span></li>`).join('');
      out.innerHTML = `<div class="alert alert-${r.missingSections?.length || r.missingImages?.length ? 'warning' : 'success'} py-2">${esc(r.summary)}</div>`
        + (sections ? `<div class="fw-semibold mt-2">Missing sections</div><ul>${sections}</ul>` : '')
        + (images ? `<div class="fw-semibold mt-2">Missing images</div><ul>${images}</ul>` : '');
      if (r.fixed) { showSaveToast?.('Restored from the original'); loadPreview?.(page); }
    } catch (err) {
      out.innerHTML = `<div class="alert alert-danger py-2">${esc(err.message)}</div>`;
    } finally {
      buttons.forEach((b) => { b.disabled = false; });
    }
  }

  return {
    bind() {
      document.body.insertAdjacentHTML('beforeend', html);
      const modal = new bootstrap.Modal(document.getElementById('recrawlModal'));
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'recrawlBtn';
      btn.className = 'btn btn-sm btn-outline-info ms-2';
      btn.innerHTML = '<i class="bi bi-arrow-repeat me-1"></i>Compare with original';
      btn.addEventListener('click', () => { document.getElementById('recrawlResult').innerHTML = ''; modal.show(); run(false); });
      (pageSelect?.parentElement || document.body).appendChild(btn);
      document.getElementById('recrawlCompareBtn').addEventListener('click', () => run(false));
      document.getElementById('recrawlFixBtn').addEventListener('click', () => run(true));
    },
  };
}
