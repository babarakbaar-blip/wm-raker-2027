window.WMViewDashboard = {
  renderKPI(container, divisions, programs, role) {
    const total = programs.length;
    const approve = programs.filter(p => p.bod_status === 'approve').length;
    const revisi = programs.filter(p => p.bod_status === 'revisi').length;
    const reject = programs.filter(p => p.bod_status === 'reject').length;
    const pending = programs.filter(p => p.bod_status === 'pending').length;
    const decided = total - pending;
    const pct = total ? Math.round((decided / total) * 100) : 0;

    container.innerHTML = `
      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">${role === 'divisi' ? 'Program Divisi' : 'Total Program & Sub'}</div>
          <div class="kpi-value">${total}</div>
          <div class="kpi-sub">${divisions.length} Divisi</div>
        </div>
        <div class="kpi-card is-approve"><div class="kpi-label">Approved</div><div class="kpi-value">${approve}</div><div class="kpi-sub">${total ? Math.round(approve/total*100) : 0}%</div></div>
        <div class="kpi-card is-revisi"><div class="kpi-label">Revisi / Hold</div><div class="kpi-value">${revisi}</div><div class="kpi-sub">${total ? Math.round(revisi/total*100) : 0}%</div></div>
        <div class="kpi-card is-reject"><div class="kpi-label">Rejected</div><div class="kpi-value">${reject}</div><div class="kpi-sub">${total ? Math.round(reject/total*100) : 0}%</div></div>
        <div class="kpi-card is-pending"><div class="kpi-label">Belum Diputuskan</div><div class="kpi-value">${pending}</div><div class="kpi-sub">${total ? Math.round(pending/total*100) : 0}% tersisa</div></div>
      </section>
      <section class="progress-panel">
        <div class="progress-header">
          <span>Progres Keputusan BOD</span>
          <span>${decided} / ${total} Item Diputuskan (${pct}%)</span>
        </div>
        <div class="stacked-bar">
          ${total ? `
            <div class="bar-seg seg-approve" style="width:${approve/total*100}%"></div>
            <div class="bar-seg seg-revisi" style="width:${revisi/total*100}%"></div>
            <div class="bar-seg seg-reject" style="width:${reject/total*100}%"></div>
            <div class="bar-seg seg-pending" style="width:${pending/total*100}%"></div>
          ` : ''}
        </div>
      </section>`;
  },

  renderRecaps(container, divisions, programs, role) {
    const U = window.WMUtils;
    const catRows = U.CATEGORIES.map(cat => {
      const list = programs.filter(p => p.category === cat);
      const a = list.filter(p => p.bod_status === 'approve').length;
      const rv = list.filter(p => p.bod_status === 'revisi').length;
      const rj = list.filter(p => p.bod_status === 'reject').length;
      return `
        <tr>
          <td><span class="cat-pill ${U.CAT_CLASS[cat] || ''}">${U.escapeHtml(cat)}</span></td>
          <td class="num"><strong>${list.length}</strong></td>
          <td class="num" style="color:var(--approve);font-weight:700">${a}</td>
          <td class="num" style="color:var(--accent);font-weight:700">${rv}</td>
          <td class="num" style="color:var(--reject);font-weight:700">${rj}</td>
        </tr>`;
    }).join('');

    const divPanel = role === 'divisi' ? '' : `
      <div class="panel">
        <div class="panel-header"><h2>Rekapitulasi per Divisi</h2><span>${divisions.length} Divisi</span></div>
        <table class="recap-table">
          <thead><tr><th>Divisi</th><th class="num">Total</th><th class="num">Approve</th><th class="num">Revisi</th><th class="num">Reject</th><th class="num">Pending</th></tr></thead>
          <tbody>
            ${divisions.map(d => {
              const list = programs.filter(p => p.division_code === d.code);
              return `
                <tr>
                  <td><strong>${U.escapeHtml(d.name)}</strong></td>
                  <td class="num">${list.length}</td>
                  <td class="num" style="color:var(--approve);font-weight:700">${list.filter(p => p.bod_status === 'approve').length}</td>
                  <td class="num" style="color:var(--accent);font-weight:700">${list.filter(p => p.bod_status === 'revisi').length}</td>
                  <td class="num" style="color:var(--reject);font-weight:700">${list.filter(p => p.bod_status === 'reject').length}</td>
                  <td class="num">${list.filter(p => p.bod_status === 'pending').length}</td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;

    container.innerHTML = `
      <section class="recap-grid">
        ${divPanel}
        <div class="panel">
          <div class="panel-header"><h2>Rekapitulasi per Kategori</h2><span>4 Kategori</span></div>
          <table class="recap-table">
            <thead><tr><th>Kategori</th><th class="num">Total</th><th class="num">Approve</th><th class="num">Revisi</th><th class="num">Reject</th></tr></thead>
            <tbody>${catRows}</tbody>
          </table>
        </div>
      </section>`;
  },

  renderGantt(root, divisions, programs) {
    const U = window.WMUtils;
    const divMap = {};
    divisions.forEach(d => { divMap[d.code] = d.name; });
    const qOrder = { Q1: 1, Q2: 2, Q3: 3, Q4: 4 };
    const scheduled = programs.filter(p => p.quarter);
    const unset = programs.filter(p => !p.quarter);

    const rowsHtml = scheduled.length ? scheduled.map(it => {
      const startIdx = qOrder[it.quarter] || 99;
      const isSpan = (it.category === 'Recurring' || it.category === 'Continuous');
      const bar = (qKey) => {
        const idx = qOrder[qKey];
        if (!isSpan) return it.quarter === qKey ? `<div class="gantt-bar gb-${it.bod_status}">${qKey}</div>` : '';
        if (idx < startIdx) return '';
        if (idx === startIdx) {
          const lbl = it.category === 'Recurring' ? (it.recur_freq || 'Recurring') : 'Continuous';
          return `<div class="gantt-bar gb-${it.bod_status}">Start ${qKey} · ${U.escapeHtml(lbl)}</div>`;
        }
        return `<div class="gantt-bar gb-${it.bod_status} is-cont">→ Berlanjut</div>`;
      };
      return `
        <tr>
          <td><strong>${U.escapeHtml(divMap[it.division_code] || it.division_code)}</strong></td>
          <td>${it.parent_id ? '<span class="sub-badge">SUB</span>' : ''}<strong>${U.escapeHtml(it.title)}</strong></td>
          <td><span class="cat-pill ${U.CAT_CLASS[it.category] || ''}">${U.escapeHtml(it.category)}</span></td>
          <td><span class="status-pill st-${it.bod_status}">${U.STATUS_LABEL[it.bod_status] || it.bod_status}</span></td>
          <td>${bar('Q1')}</td><td>${bar('Q2')}</td><td>${bar('Q3')}</td><td>${bar('Q4')}</td>
        </tr>`;
    }).join('') : `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-muted);">Belum ada program terjadwal.</td></tr>`;

    root.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2>Gantt Chart Timeline Program 2027 (${scheduled.length} Terjadwal, ${unset.length} Belum Isi Q)</h2>
          <span>Biru: Pending • Hijau: Approve • Oranye: Revisi • Merah: Reject</span>
        </div>
        <div style="overflow-x:auto;">
          <table class="gantt-table">
            <thead>
              <tr>
                <th style="width:150px;">Divisi</th><th>Program / Sub-Program</th><th style="width:150px;">Kategori</th><th style="width:120px;">Status BOD</th>
                <th class="q-head">Q1 2027</th><th class="q-head">Q2 2027</th><th class="q-head">Q3 2027</th><th class="q-head">Q4 2027</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>`;
  }
};
