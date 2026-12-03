(function () {
  const U = window.WMUtils;
  let cachedData = { divisions: [], programs: [] };

  async function loadAndRender() {
    const sess = window.WMSession.get();
    const header = document.getElementById('appHeader');
    const root = document.getElementById('appRoot');
    const demoBanner = document.getElementById('demoBanner');
    if (demoBanner) demoBanner.style.display = window.WMAPI.isLive ? 'none' : 'block';

    const hash = window.location.hash || '#/';
    if (!sess) {
      header.style.display = 'none';
      await window.WMViewLogin.render(root);
      return;
    }

    header.style.display = 'flex';
    header.innerHTML = `
      <div class="brand-wrap">
        <img src="assets/logo-white.png" alt="WM Center" onerror="this.style.display='none'" />
        <div>
          <h1>Portal Approval Raker 2027</h1>
          <p>${U.escapeHtml(sess.display_name)} (${sess.role.toUpperCase()})</p>
        </div>
      </div>
      <div class="nav-actions">
        ${sess.role === 'divisi' ? `<button class="btn btn-outline-light" onclick="location.hash='#/divisi'">📋 Program Divisi</button>` : `
          <button class="btn ${hash === '#/bod' ? 'btn-primary' : 'btn-outline-light'}" onclick="location.hash='#/bod'">📋 Scorecard &amp; Recap</button>
          <button class="btn ${hash === '#/bod/timeline' ? 'btn-primary' : 'btn-outline-light'}" onclick="location.hash='#/bod/timeline'">📊 Gantt Chart Q1–Q4</button>
        `}
        ${sess.role === 'admin' ? `<button class="btn ${hash === '#/admin' ? 'btn-primary' : 'btn-outline-light'}" onclick="location.hash='#/admin'">⚙ Admin &amp; Log</button>` : ''}
        <button class="btn btn-accent" id="btnExportXlsx">⬇ Export Excel</button>
        <button class="btn btn-outline-light" id="btnLogout">Keluar</button>
      </div>`;

    document.getElementById('btnLogout').onclick = async () => {
      await window.WMAPI.logout(sess.token);
      window.WMSession.clear();
      window.location.hash = '#/';
    };

    try {
      cachedData = await window.WMAPI.listPrograms(sess.token, {});
    } catch (e) {
      root.innerHTML = `<div class="panel" style="padding:24px;color:var(--reject);">${U.escapeHtml(e.message)}</div>`;
      return;
    }

    document.getElementById('btnExportXlsx').onclick = () => {
      window.WMExcel.exportWorkbook(cachedData.divisions, cachedData.programs);
    };

    if (hash === '#/admin' && sess.role === 'admin') {
      await window.WMViewAdmin.render(root, sess);
    } else if (hash === '#/bod/timeline' && sess.role !== 'divisi') {
      window.WMViewDashboard.renderGantt(root, cachedData.divisions, cachedData.programs);
    } else {
      window.WMViewScorecard.render(root, cachedData.divisions, cachedData.programs, sess, loadAndRender);
    }
  }

  window.addEventListener('hashchange', loadAndRender);
  window.addEventListener('DOMContentLoaded', loadAndRender);
})();
