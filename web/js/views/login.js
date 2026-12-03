window.WMViewLogin = {
  async render(root) {
    const U = window.WMUtils;
    let targets = [];
    try {
      targets = await window.WMAPI.listLoginTargets();
    } catch (e) {
      root.innerHTML = `<div class="login-wrap"><div class="login-body"><p style="color:var(--reject)">${U.escapeHtml(e.message)}</p></div></div>`;
      return;
    }

    const demoHint = window.WMAPI.isLive ? '' : `
      <div style="background:#F1F5F9;border:1px solid #CBD5E1;border-radius:8px;padding:10px;font-size:11.5px;color:#475569;">
        <strong>PIN Demo Lokal:</strong><br/>
        • Admin Finance: <code>123456</code><br/>
        • BOD: <code>111111</code><br/>
        • PIC Divisi (GA → HR): <code>101010</code>, <code>102020</code>, dst.
      </div>`;

    root.innerHTML = `
      <div class="login-wrap">
        <div class="login-head">
          <img src="assets/logo-white.png" alt="WM Center" onerror="this.style.display='none'" />
          <h2>Portal Approval Raker 2027</h2>
          <p>Pilih Akun / Divisi dan Masukkan PIN</p>
        </div>
        <form class="login-body" id="loginForm">
          <div class="form-group">
            <label for="loginUser">Akun / Divisi</label>
            <select id="loginUser" required>
              ${targets.map(t => `<option value="${U.escapeAttr(t.username)}">${U.escapeHtml(t.display_name)} (${t.role.toUpperCase()})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label for="loginPin">PIN Akses</label>
            <input type="password" id="loginPin" placeholder="Masukkan PIN..." required autocomplete="current-password" />
          </div>
          <div id="loginError" style="color:var(--reject);font-size:12.5px;font-weight:600;display:none;"></div>
          <button type="submit" class="btn btn-primary" style="justify-content:center;padding:10px;">Masuk ke Portal</button>
          ${demoHint}
        </form>
      </div>`;

    document.getElementById('loginForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const errEl = document.getElementById('loginError');
      errEl.style.display = 'none';
      const username = document.getElementById('loginUser').value;
      const pin = document.getElementById('loginPin').value;
      try {
        const sess = await window.WMAPI.login(username, pin);
        window.WMSession.set(sess);
        window.WMUtils.showToast(`Selamat datang, ${sess.display_name}`);
        window.location.hash = sess.role === 'divisi' ? '#/divisi' : '#/bod';
      } catch (e) {
        errEl.textContent = e.message;
        errEl.style.display = 'block';
      }
    });
  }
};
