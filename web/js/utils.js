window.WMUtils = {
  CATEGORIES: [
    'Sekali Jalan (One-off)',
    'Recurring',
    'Continuous',
    'Campaign & Event'
  ],
  CAT_CLASS: {
    'Sekali Jalan (One-off)': 'cat-oneoff',
    'Recurring': 'cat-recurring',
    'Continuous': 'cat-continuous',
    'Campaign & Event': 'cat-campaign'
  },
  FREQ_OPTIONS: ['Every Week', 'Every Month', 'Every Quartal', 'Every Semester'],
  STATUS_LABEL: {
    approve: '✓ Approved',
    revisi: '⟳ Revisi',
    reject: '✕ Rejected',
    pending: '⏳ Menunggu BOD'
  },
  escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },
  escapeAttr(str) {
    return this.escapeHtml(str).replace(/'/g, '&#39;');
  },
  safeExcelCell(val) {
    const s = String(val ?? '');
    return /^[=+\-@]/.test(s) ? "'" + s : s;
  },
  showToast(msg) {
    const el = document.getElementById('appToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  },
  debounce(fn, ms) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
  }
};
