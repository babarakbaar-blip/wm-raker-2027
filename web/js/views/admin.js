window.WMViewAdmin = {
  async render(root, session) {
    const U = window.WMUtils;
    const tok = session.token;
    const [users, logs] = await Promise.all([
      window.WMAPI.adminListUsers(tok),
      window.WMAPI.adminAuditLogs(tok, 80)
    ]);

    root.innerHTML = `
      <div class="panel">
        <div class="panel-header"><h2>Kelola Akun &amp; PIN (3 Role)</h2><span>Admin Finance</span></div>
        <div style="overflow-x:auto;">
          <table class="scorecard-table">
            <thead><tr><th>Username</th><th>Nama Tampilan</th><th>Role</th><th>Divisi</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${users.map(u => `
                <tr>
                  <td class="prog-id">${U.escapeHtml(u.username)}</td>
                  <td><strong>${U.escapeHtml(u.display_name)}</strong></td>
                  <td>${U.escapeHtml(u.role.toUpperCase())}</td>
                  <td>${U.escapeHtml(u.division_code || '-')}</td>
                  <td>${u.is_locked ? '<span class="status-pill st-reject">Terkunci</span>' : '<span class="status-pill st-approve">Aktif</span>'}</td>
                  <td>
                    <button class="btn btn-outline btn-sm" data-set-pin="${U.escapeAttr(u.id)}">Ubah PIN</button>
                    ${u.is_locked ? `<button class="btn btn-accent btn-sm" data-unlock="${U.escapeAttr(u.id)}">Buka Kunci</button>` : ''}
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h2>Audit Log Aktivitas Terbaru</h2><span>${logs.length} entri</span></div>
        <div style="overflow-x:auto;">
          <table class="scorecard-table">
            <thead><tr><th>Waktu</th><th>Aktor</th><th>Role</th><th>Aksi</th><th>Target ID</th><th>Detail</th></tr></thead>
            <tbody>
              ${logs.map(l => `
                <tr>
                  <td style="white-space:nowrap;font-size:11.5px;">${U.escapeHtml(new Date(l.created_at).toLocaleString('id-ID'))}</td>
                  <td><strong>${U.escapeHtml(l.actor_username)}</strong></td>
                  <td>${U.escapeHtml(l.actor_role)}</td>
                  <td><span class="status-pill st-pending">${U.escapeHtml(l.action)}</span></td>
                  <td class="prog-id">${U.escapeHtml(l.entity_id || '-')}</td>
                  <td style="font-size:11.5px;color:var(--text-muted);">${U.escapeHtml(JSON.stringify(l.detail || {}))}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;

    root.querySelectorAll('[data-set-pin]').forEach(b => b.onclick = async () => {
      const pin = prompt('Masukkan PIN baru (minimal 4 karakter):');
      if (!pin) return;
      try { await window.WMAPI.adminSetPin(tok, b.dataset.setPin, pin); U.showToast('PIN diperbarui.'); this.render(root, session); } catch (e) { alert(e.message); }
    });
    root.querySelectorAll('[data-unlock]').forEach(b => b.onclick = async () => {
      try { await window.WMAPI.adminUnlockUser(tok, b.dataset.unlock); U.showToast('Akun dibuka.'); this.render(root, session); } catch (e) { alert(e.message); }
    });
  }
};
