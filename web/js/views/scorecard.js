window.WMViewScorecard = {
  filters: { q: '', div: 'ALL', cat: 'ALL', quarter: 'ALL', status: 'ALL' },

  render(root, divisions, programs, session, onReload) {
    const U = window.WMUtils;
    const isApprover = (session.role === 'bod' || session.role === 'admin');

    root.innerHTML = `
      <div id="scKpi"></div>
      <div id="scRecap"></div>
      <section class="toolbar">
        <input type="text" id="scSearch" placeholder="Cari judul, tujuan, komentar divisi, atau ID..." value="${U.escapeAttr(this.filters.q)}" />
        ${isApprover ? `
          <select id="scDiv">
            <option value="ALL">Semua Divisi (${divisions.length})</option>
            ${divisions.map(d => `<option value="${U.escapeAttr(d.code)}" ${this.filters.div === d.code ? 'selected' : ''}>${U.escapeHtml(d.name)}</option>`).join('')}
          </select>` : ''}
        <select id="scCat">
          <option value="ALL">Semua Kategori</option>
          ${U.CATEGORIES.map(c => `<option value="${U.escapeAttr(c)}" ${this.filters.cat === c ? 'selected' : ''}>${U.escapeHtml(c)}</option>`).join('')}
        </select>
        <select id="scQuarter">
          <option value="ALL">Semua Kuartal (Q)</option>
          <option value="Q1" ${this.filters.quarter === 'Q1' ? 'selected' : ''}>Q1 2027</option>
          <option value="Q2" ${this.filters.quarter === 'Q2' ? 'selected' : ''}>Q2 2027</option>
          <option value="Q3" ${this.filters.quarter === 'Q3' ? 'selected' : ''}>Q3 2027</option>
          <option value="Q4" ${this.filters.quarter === 'Q4' ? 'selected' : ''}>Q4 2027</option>
          <option value="UNSET" ${this.filters.quarter === 'UNSET' ? 'selected' : ''}>Belum Isi Q</option>
        </select>
        <select id="scStatus">
          <option value="ALL">Semua Status BOD</option>
          <option value="pending" ${this.filters.status === 'pending' ? 'selected' : ''}>Belum Diputuskan</option>
          <option value="approve" ${this.filters.status === 'approve' ? 'selected' : ''}>Approved</option>
          <option value="revisi" ${this.filters.status === 'revisi' ? 'selected' : ''}>Revisi</option>
          <option value="reject" ${this.filters.status === 'reject' ? 'selected' : ''}>Rejected</option>
        </select>
        <button class="btn btn-outline" id="scResetBtn">Reset Filter</button>
        <span class="filter-count" id="scCount"></span>
      </section>
      <div id="scList"></div>`;

    window.WMViewDashboard.renderKPI(document.getElementById('scKpi'), divisions, programs, session.role);
    window.WMViewDashboard.renderRecaps(document.getElementById('scRecap'), divisions, programs, session.role);

    const drawList = () => this.renderCards(document.getElementById('scList'), divisions, programs, session, onReload);
    drawList();

    document.getElementById('scSearch').addEventListener('input', (e) => { this.filters.q = e.target.value; drawList(); });
    if (isApprover) document.getElementById('scDiv').addEventListener('change', (e) => { this.filters.div = e.target.value; drawList(); });
    document.getElementById('scCat').addEventListener('change', (e) => { this.filters.cat = e.target.value; drawList(); });
    document.getElementById('scQuarter').addEventListener('change', (e) => { this.filters.quarter = e.target.value; drawList(); });
    document.getElementById('scStatus').addEventListener('change', (e) => { this.filters.status = e.target.value; drawList(); });
    document.getElementById('scResetBtn').addEventListener('click', () => {
      this.filters = { q: '', div: 'ALL', cat: 'ALL', quarter: 'ALL', status: 'ALL' };
      this.render(root, divisions, programs, session, onReload);
    });
  },

  renderCards(container, divisions, programs, session, onReload) {
    const U = window.WMUtils;
    const isApprover = (session.role === 'bod' || session.role === 'admin');
    const f = this.filters;
    const q = f.q.trim().toLowerCase();

    const match = (p) => {
      if (f.cat !== 'ALL' && p.category !== f.cat) return false;
      if (f.quarter === 'UNSET' && p.quarter) return false;
      if (f.quarter !== 'ALL' && f.quarter !== 'UNSET' && p.quarter !== f.quarter) return false;
      if (f.status !== 'ALL' && p.bod_status !== f.status) return false;
      if (q) {
        const hay = `${p.id} ${p.title} ${p.objective} ${p.div_comment || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    };

    let shown = 0;
    let html = '';

    divisions.forEach(div => {
      if (isApprover && f.div !== 'ALL' && div.code !== f.div) return;
      const divProgs = programs.filter(p => p.division_code === div.code);
      const mains = divProgs.filter(p => !p.parent_id);
      const subsByParent = {};
      divProgs.filter(p => p.parent_id).forEach(s => {
        if (!subsByParent[s.parent_id]) subsByParent[s.parent_id] = [];
        subsByParent[s.parent_id].push(s);
      });

      const visibleMains = mains.filter(m => match(m) || (subsByParent[m.id] || []).some(match));
      if (!visibleMains.length && isApprover) return;

      const decided = divProgs.filter(p => p.bod_status !== 'pending').length;

      html += `
        <div class="division-card">
          <div class="division-header">
            <div class="division-title">
              <h3>${U.escapeHtml(div.name)}</h3>
              <span>Sumber: ${U.escapeHtml(div.source_pdf || '-')}</span>
            </div>
            <div class="division-meta">
              <span class="div-badge">${decided} / ${divProgs.length} Diputuskan</span>
              <button class="btn btn-accent btn-sm" data-add-div="${U.escapeAttr(div.code)}">+ Tambah Program</button>
              ${isApprover ? `<button class="btn btn-primary btn-sm" data-bulk-div="${U.escapeAttr(div.code)}">✓ Approve Sisa Divisi</button>` : ''}
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table class="scorecard-table">
              <thead>
                <tr>
                  <th style="width:62px;">ID</th>
                  <th style="width:19%;">Judul Program &amp; Aksi</th>
                  <th style="width:130px;">Kategori</th>
                  <th style="width:112px;">Kuartal (Q)</th>
                  <th style="min-width:290px;">Tujuan Singkat</th>
                  <th style="width:145px;">Komentar Divisi</th>
                  <th style="width:162px;">Keputusan BOD</th>
                  <th style="width:125px;">Catatan BOD</th>
                </tr>
              </thead>
              <tbody>
                ${visibleMains.map(p => {
                  shown++;
                  const subs = (subsByParent[p.id] || []).filter(s => match(s) || match(p));
                  shown += subs.length;
                  return this.renderRow(p, false, isApprover) + subs.map(s => this.renderRow(s, true, isApprover)).join('');
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
    });

    container.innerHTML = html || `<div class="panel" style="padding:32px;text-align:center;color:var(--text-muted);">Tidak ada program yang cocok dengan filter.</div>`;
    document.getElementById('scCount').textContent = `Menampilkan ${shown} item`;
    this.bindEvents(container, programs, session, onReload);
  },

  renderRow(p, isSub, isApprover) {
    const U = window.WMUtils;
    const isStart = (p.category === 'Recurring' || p.category === 'Continuous');
    const prefix = isStart ? 'Start ' : '';
    const qCell = `
      <div class="q-stack">
        <select class="q-select ${p.quarter ? 'q-filled' : ''}" data-q-id="${U.escapeAttr(p.id)}">
          <option value="" ${!p.quarter ? 'selected' : ''}>${isStart ? 'Start Q?' : 'Pilih Q'}</option>
          ${['Q1','Q2','Q3','Q4'].map(q => `<option value="${q}" ${p.quarter === q ? 'selected' : ''}>${prefix}${q}</option>`).join('')}
        </select>
        ${p.category === 'Recurring' ? `
          <select class="q-select q-freq" data-freq-id="${U.escapeAttr(p.id)}">
            <option value="" ${!p.recur_freq ? 'selected' : ''}>Frekuensi?</option>
            ${U.FREQ_OPTIONS.map(f => `<option value="${f}" ${p.recur_freq === f ? 'selected' : ''}>${f}</option>`).join('')}
          </select>` : ''}
      </div>`;

    const divCommentCell = !isApprover
      ? `<input type="text" class="note-input" placeholder="Komentar divisi..." value="${U.escapeAttr(p.div_comment || '')}" data-div-comment="${U.escapeAttr(p.id)}" />`
      : (p.div_comment ? `<div class="comment-box-ro">${U.escapeHtml(p.div_comment)}</div>` : `<span style="font-size:11.5px;color:var(--text-muted);">—</span>`);

    const decisionCell = isApprover ? `
      <div class="decision-group">
        <button class="dec-btn ${p.bod_status === 'approve' ? 'active-approve' : ''}" data-dec-id="${U.escapeAttr(p.id)}" data-dec="approve">✓ Approve</button>
        <button class="dec-btn ${p.bod_status === 'revisi' ? 'active-revisi' : ''}" data-dec-id="${U.escapeAttr(p.id)}" data-dec="revisi">⟳ Revisi</button>
        <button class="dec-btn ${p.bod_status === 'reject' ? 'active-reject' : ''}" data-dec-id="${U.escapeAttr(p.id)}" data-dec="reject">✕ Reject</button>
      </div>` : `<span class="status-pill st-${p.bod_status}">${U.STATUS_LABEL[p.bod_status] || p.bod_status}</span>`;

    const bodNoteCell = isApprover
      ? `<input type="text" class="note-input" placeholder="Catatan BOD..." value="${U.escapeAttr(p.bod_note || '')}" data-bod-note="${U.escapeAttr(p.id)}" />`
      : (p.bod_note ? `<div class="comment-box-ro">${U.escapeHtml(p.bod_note)}</div>` : `<span style="font-size:11.5px;color:var(--text-muted);">—</span>`);

    return `
      <tr class="${isSub ? 'sub-row' : ''} row-${p.bod_status}">
        <td class="prog-id">${U.escapeHtml(p.id)}</td>
        <td style="${isSub ? 'padding-left:18px;' : ''}">
          <div class="prog-title">${isSub ? '<span class="sub-badge">SUB</span>' : ''}${U.escapeHtml(p.title)}</div>
          <div>
            ${p.timeline_note ? `<span class="tag-timeline">🕒 ${U.escapeHtml(p.timeline_note)}</span>` : ''}
            <span class="tag-ref">${U.escapeHtml(p.slide_ref || '')}</span>
          </div>
          <div class="row-actions">
            <button class="btn btn-outline btn-sm" data-edit-id="${U.escapeAttr(p.id)}">✎ Edit</button>
            ${!isSub ? `<button class="btn btn-outline btn-sm" data-sub-id="${U.escapeAttr(p.id)}">+ Sub</button>` : ''}
            <button class="btn-danger-ghost" data-del-id="${U.escapeAttr(p.id)}">🗑 Hapus</button>
          </div>
        </td>
        <td><span class="cat-pill ${U.CAT_CLASS[p.category] || ''}">${U.escapeHtml(p.category)}</span></td>
        <td>${qCell}</td>
        <td>${U.escapeHtml(p.objective)}</td>
        <td>${divCommentCell}</td>
        <td>${decisionCell}</td>
        <td>${bodNoteCell}</td>
      </tr>`;
  },

  bindEvents(container, programs, session, onReload) {
    const tok = session.token;
    const API = window.WMAPI;
    const U = window.WMUtils;

    container.querySelectorAll('[data-add-div]').forEach(b => b.onclick = () => this.openModal({ division_code: b.dataset.addDiv }, onReload));
    container.querySelectorAll('[data-edit-id]').forEach(b => b.onclick = () => {
      const p = programs.find(x => x.id === b.dataset.editId);
      if (p) this.openModal(p, onReload);
    });
    container.querySelectorAll('[data-sub-id]').forEach(b => b.onclick = () => {
      const p = programs.find(x => x.id === b.dataset.subId);
      if (p) this.openModal({ division_code: p.division_code, parent_id: p.id, category: p.category, parentTitle: p.title }, onReload);
    });
    container.querySelectorAll('[data-del-id]').forEach(b => b.onclick = async () => {
      if (!confirm('Hapus program/sub-program ini?')) return;
      try { await API.deleteProgram(tok, b.dataset.delId); U.showToast('Terhapus.'); onReload(); } catch (e) { alert(e.message); }
    });
    container.querySelectorAll('[data-bulk-div]').forEach(b => b.onclick = async () => {
      if (!confirm('Approve semua program pending di divisi ini?')) return;
      try { await API.bulkApproveDivision(tok, b.dataset.bulkDiv); U.showToast('Bulk approve selesai.'); onReload(); } catch (e) { alert(e.message); }
    });
    container.querySelectorAll('[data-q-id]').forEach(sel => sel.onchange = async () => {
      const p = programs.find(x => x.id === sel.dataset.qId);
      try { await API.updateQuarter(tok, sel.dataset.qId, sel.value, p ? p.recur_freq : ''); onReload(); } catch (e) { alert(e.message); }
    });
    container.querySelectorAll('[data-freq-id]').forEach(sel => sel.onchange = async () => {
      const p = programs.find(x => x.id === sel.dataset.freqId);
      try { await API.updateQuarter(tok, sel.dataset.freqId, p ? p.quarter : '', sel.value); onReload(); } catch (e) { alert(e.message); }
    });
    container.querySelectorAll('[data-dec-id]').forEach(btn => btn.onclick = async () => {
      const p = programs.find(x => x.id === btn.dataset.decId);
      const next = (p && p.bod_status === btn.dataset.dec) ? 'pending' : btn.dataset.dec;
      try { await API.decideProgram(tok, btn.dataset.decId, next, null); onReload(); } catch (e) { alert(e.message); }
    });
    container.querySelectorAll('[data-div-comment]').forEach(inp => inp.oninput = U.debounce(async () => {
      try { await API.updateDivComment(tok, inp.dataset.divComment, inp.value); U.showToast('Komentar tersimpan.'); } catch (e) { alert(e.message); }
    }, 500));
    container.querySelectorAll('[data-bod-note]').forEach(inp => inp.oninput = U.debounce(async () => {
      try { await API.decideProgram(tok, inp.dataset.bodNote, null, inp.value); U.showToast('Catatan BOD tersimpan.'); } catch (e) { alert(e.message); }
    }, 500));
  },

  openModal(data, onReload) {
    const U = window.WMUtils;
    const isEdit = Boolean(data.id);
    const isSub = Boolean(data.parent_id);
    const host = document.getElementById('appModalHost');
    host.innerHTML = `
      <div class="modal-backdrop open">
        <div class="modal">
          <div class="modal-header">
            <h3>${isEdit ? 'Edit Program' : (isSub ? 'Tambah Sub-Program' : 'Tambah Program Baru')}</h3>
            <button class="modal-close" id="mClose">&times;</button>
          </div>
          <div class="modal-body">
            <div class="form-group"><label>Judul *</label><input id="mTitle" value="${U.escapeAttr(data.title || '')}" /></div>
            ${!isSub ? `
              <div class="form-group"><label>Kategori *</label>
                <select id="mCat">${U.CATEGORIES.map(c => `<option value="${U.escapeAttr(c)}" ${data.category === c ? 'selected' : ''}>${U.escapeHtml(c)}</option>`).join('')}</select>
              </div>` : ''}
            <div class="form-group"><label>Kuartal (Q / Start Q)</label>
              <select id="mQ">
                <option value="">Belum Ditentukan</option>
                ${['Q1','Q2','Q3','Q4'].map(q => `<option value="${q}" ${data.quarter === q ? 'selected' : ''}>${q} 2027</option>`).join('')}
              </select>
            </div>
            <div class="form-group" id="mFreqGrp" style="display:${data.category === 'Recurring' ? 'block' : 'none'}"><label>Frekuensi Recurring</label>
              <select id="mFreq">
                <option value="">Pilih Frekuensi</option>
                ${U.FREQ_OPTIONS.map(f => `<option value="${f}" ${data.recur_freq === f ? 'selected' : ''}>${f}</option>`).join('')}
              </select>
            </div>
            <div class="form-group"><label>Keterangan Timeline</label><input id="mTl" value="${U.escapeAttr(data.timeline_note || '')}" /></div>
            <div class="form-group"><label>Tujuan Singkat *</label><textarea id="mObj" rows="3">${U.escapeHtml(data.objective || '')}</textarea></div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" id="mCancel">Batal</button>
            <button class="btn btn-primary" id="mSave">Simpan</button>
          </div>
        </div>
      </div>`;

    const close = () => { host.innerHTML = ''; };
    document.getElementById('mClose').onclick = close;
    document.getElementById('mCancel').onclick = close;
    if (!isSub) {
      document.getElementById('mCat').onchange = (e) => {
        document.getElementById('mFreqGrp').style.display = e.target.value === 'Recurring' ? 'block' : 'none';
      };
    }
    document.getElementById('mSave').onclick = async () => {
      const cat = isSub ? data.category : document.getElementById('mCat').value;
      const payload = {
        id: data.id || null,
        division_code: data.division_code,
        parent_id: data.parent_id || null,
        title: document.getElementById('mTitle').value.trim(),
        category: cat,
        quarter: document.getElementById('mQ').value,
        recur_freq: cat === 'Recurring' ? document.getElementById('mFreq').value : '',
        timeline_note: document.getElementById('mTl').value.trim(),
        objective: document.getElementById('mObj').value.trim(),
        expected_updated_at: data.updated_at || null
      };
      try {
        await window.WMAPI.saveProgram(window.WMSession.token(), payload);
        close();
        U.showToast('Program tersimpan.');
        onReload();
      } catch (e) { alert(e.message); }
    };
  }
};
