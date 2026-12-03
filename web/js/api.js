window.WMAPI = (function () {
  const cfg = window.WM_CONFIG || {};
  const isLive = Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_URL !== 'YOUR_SUPABASE_URL' && window.supabase);
  const client = isLive ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;

  // --- Demo Mode Local Store (aktif jika config.js belum diisi Supabase) ---
  const DEMO_KEY = 'wm_raker_2027_demo_db_v2';
  function getDemoDb() {
    let raw = localStorage.getItem(DEMO_KEY);
    if (raw) return JSON.parse(raw);
    const seed = window.WM_DEMO_SEED || { divisions: [], programs: [] };
    const users = [
      { id: 'u-admin', username: 'admin', display_name: 'Admin Finance', role: 'admin', division_code: null, pin: '123456', is_active: true, is_locked: false },
      { id: 'u-bod', username: 'bod', display_name: 'BOD (Board of Directors)', role: 'bod', division_code: null, pin: '111111', is_active: true, is_locked: false }
    ].concat(seed.divisions.map((d, i) => ({
      id: 'u-' + d.code.toLowerCase(),
      username: 'div-' + d.code.toLowerCase(),
      display_name: 'PIC ' + d.name,
      role: 'divisi',
      division_code: d.code,
      pin: String(101010 + i * 1010),
      is_active: true,
      is_locked: false
    })));
    const db = { divisions: seed.divisions, programs: seed.programs.map(p => ({ ...p })), users, logs: [] };
    localStorage.setItem(DEMO_KEY, JSON.stringify(db));
    return db;
  }
  function saveDemoDb(db) { localStorage.setItem(DEMO_KEY, JSON.stringify(db)); }
  function demoUser() { return window.WMSession.get(); }

  function mapError(err) {
    const msg = (err && err.message) ? err.message : String(err || 'Terjadi kesalahan.');
    if (msg.includes('AUTH_EXPIRED') || msg.includes('AUTH_REQUIRED')) {
      window.WMSession.clear();
      window.location.hash = '#/';
      return new Error('Sesi berakhir. Silakan masukkan PIN lagi.');
    }
    if (msg.includes(':')) {
      const parts = msg.split(':');
      return new Error(parts[parts.length - 1].trim());
    }
    return new Error(msg);
  }

  async function callRpc(fn, args = {}) {
    const { data, error } = await client.rpc(fn, args);
    if (error) throw mapError(error);
    return data;
  }

  return {
    isLive,
    async ping() { return isLive ? callRpc('rpc_ping') : { ok: true, mode: 'demo' }; },
    async listLoginTargets() {
      if (isLive) return callRpc('rpc_list_login_targets');
      const db = getDemoDb();
      return db.users.filter(u => u.is_active).map(u => {
        const div = db.divisions.find(d => d.code === u.division_code);
        return { username: u.username, display_name: u.display_name, role: u.role, division_code: u.division_code, division_name: div ? div.name : '' };
      });
    },
    async login(p_username, p_pin) {
      if (isLive) return callRpc('rpc_login', { p_username, p_pin });
      const db = getDemoDb();
      const u = db.users.find(x => x.username === p_username && x.is_active);
      if (!u || u.pin !== p_pin) throw new Error('PIN salah (Mode Demo: lihat petunjuk PIN di bawah form).');
      const div = db.divisions.find(d => d.code === u.division_code);
      db.logs.unshift({ id: Date.now(), actor_username: u.username, actor_role: u.role, action: 'LOGIN', entity_id: u.username, detail: {}, created_at: new Date().toISOString() });
      saveDemoDb(db);
      return {
        token: 'demo-' + u.username,
        username: u.username,
        display_name: u.display_name,
        role: u.role,
        division_code: u.division_code || '',
        division_name: div ? div.name : '',
        expires_at: new Date(Date.now() + 8 * 3600 * 1000).toISOString()
      };
    },
    async logout(p_token) {
      if (isLive) return callRpc('rpc_logout', { p_token });
      return { ok: true };
    },
    async listPrograms(p_token, p_filters = {}) {
      if (isLive) return callRpc('rpc_list_programs', { p_token, p_filters });
      const db = getDemoDb();
      const sess = demoUser();
      const divCode = (sess && sess.role === 'divisi') ? sess.division_code : (p_filters.division_code || null);
      return {
        divisions: db.divisions.filter(d => !divCode || d.code === divCode),
        programs: db.programs.filter(p => !p.is_deleted && (!divCode || p.division_code === divCode))
      };
    },
    async saveProgram(p_token, p_payload) {
      if (isLive) return callRpc('rpc_save_program', { p_token, p_payload });
      const db = getDemoDb();
      const sess = demoUser();
      const now = new Date().toISOString();
      if (p_payload.id) {
        const idx = db.programs.findIndex(p => p.id === p_payload.id);
        if (idx < 0) throw new Error('Program tidak ditemukan.');
        const cur = db.programs[idx];
        cur.title = p_payload.title;
        if (!cur.parent_id) cur.category = p_payload.category;
        cur.quarter = p_payload.quarter || '';
        cur.recur_freq = cur.category === 'Recurring' ? (p_payload.recur_freq || '') : '';
        cur.timeline_note = p_payload.timeline_note || '';
        cur.objective = p_payload.objective;
        cur.updated_at = now;
        if (!cur.parent_id) {
          db.programs.forEach(s => { if (s.parent_id === cur.id) s.category = cur.category; });
        }
        db.logs.unshift({ id: Date.now(), actor_username: sess.username, actor_role: sess.role, action: 'UPDATE', entity_id: cur.id, detail: { title: cur.title }, created_at: now });
        saveDemoDb(db);
        return cur;
      }
      const parent = p_payload.parent_id ? db.programs.find(p => p.id === p_payload.parent_id) : null;
      const id = (parent ? parent.id + '-S' : (p_payload.division_code || sess.division_code) + '-') + Date.now().toString(36).toUpperCase();
      const item = {
        id,
        division_code: parent ? parent.division_code : (p_payload.division_code || sess.division_code),
        parent_id: parent ? parent.id : null,
        title: p_payload.title,
        category: parent ? parent.category : p_payload.category,
        quarter: p_payload.quarter || '',
        recur_freq: (parent ? parent.category : p_payload.category) === 'Recurring' ? (p_payload.recur_freq || '') : '',
        timeline_note: p_payload.timeline_note || '',
        slide_ref: 'Input Portal',
        objective: p_payload.objective,
        div_comment: '',
        bod_status: 'pending',
        bod_note: '',
        decided_by: '',
        decided_at: null,
        updated_at: now
      };
      db.programs.push(item);
      db.logs.unshift({ id: Date.now(), actor_username: sess.username, actor_role: sess.role, action: 'CREATE', entity_id: id, detail: { title: item.title }, created_at: now });
      saveDemoDb(db);
      return item;
    },
    async deleteProgram(p_token, p_id) {
      if (isLive) return callRpc('rpc_delete_program', { p_token, p_id });
      const db = getDemoDb();
      const sess = demoUser();
      db.programs.forEach(p => { if (p.id === p_id || p.parent_id === p_id) p.is_deleted = true; });
      db.logs.unshift({ id: Date.now(), actor_username: sess.username, actor_role: sess.role, action: 'DELETE', entity_id: p_id, detail: {}, created_at: new Date().toISOString() });
      saveDemoDb(db);
      return { ok: true };
    },
    async updateDivComment(p_token, p_id, p_comment) {
      if (isLive) return callRpc('rpc_update_div_comment', { p_token, p_id, p_comment });
      const db = getDemoDb();
      const p = db.programs.find(x => x.id === p_id);
      if (p) { p.div_comment = p_comment; p.updated_at = new Date().toISOString(); saveDemoDb(db); }
      return p;
    },
    async updateQuarter(p_token, p_id, p_quarter, p_freq) {
      if (isLive) return callRpc('rpc_update_quarter', { p_token, p_id, p_quarter, p_freq });
      const db = getDemoDb();
      const p = db.programs.find(x => x.id === p_id);
      if (p) { p.quarter = p_quarter; p.recur_freq = p.category === 'Recurring' ? p_freq : ''; p.updated_at = new Date().toISOString(); saveDemoDb(db); }
      return p;
    },
    async decideProgram(p_token, p_id, p_status, p_note) {
      if (isLive) return callRpc('rpc_decide_program', { p_token, p_id, p_status, p_note });
      const db = getDemoDb();
      const sess = demoUser();
      const p = db.programs.find(x => x.id === p_id);
      if (p) {
        if (p_status !== null && p_status !== undefined) p.bod_status = p_status;
        if (p_note !== null && p_note !== undefined) p.bod_note = p_note;
        p.decided_by = sess.display_name;
        p.decided_at = new Date().toISOString();
        db.logs.unshift({ id: Date.now(), actor_username: sess.username, actor_role: sess.role, action: 'DECIDE', entity_id: p_id, detail: { status: p.bod_status }, created_at: p.decided_at });
        saveDemoDb(db);
      }
      return p;
    },
    async bulkApproveDivision(p_token, p_division_code) {
      if (isLive) return callRpc('rpc_bulk_approve_division', { p_token, p_division_code });
      const db = getDemoDb();
      const sess = demoUser();
      let cnt = 0;
      db.programs.forEach(p => {
        if (!p.is_deleted && p.division_code === p_division_code && p.bod_status === 'pending') {
          p.bod_status = 'approve'; p.decided_by = sess.display_name; p.decided_at = new Date().toISOString(); cnt++;
        }
      });
      db.logs.unshift({ id: Date.now(), actor_username: sess.username, actor_role: sess.role, action: 'BULK_APPROVE', entity_id: p_division_code, detail: { count: cnt }, created_at: new Date().toISOString() });
      saveDemoDb(db);
      return { ok: true, approved_count: cnt };
    },
    async adminListUsers(p_token) {
      if (isLive) return callRpc('rpc_admin_list_users', { p_token });
      return getDemoDb().users;
    },
    async adminSetPin(p_token, p_user_id, p_new_pin) {
      if (isLive) return callRpc('rpc_admin_set_pin', { p_token, p_user_id, p_new_pin });
      const db = getDemoDb();
      const u = db.users.find(x => x.id === p_user_id);
      if (u) { u.pin = p_new_pin; u.is_locked = false; saveDemoDb(db); }
      return { ok: true };
    },
    async adminUnlockUser(p_token, p_user_id) {
      if (isLive) return callRpc('rpc_admin_unlock_user', { p_token, p_user_id });
      const db = getDemoDb();
      const u = db.users.find(x => x.id === p_user_id);
      if (u) { u.is_locked = false; saveDemoDb(db); }
      return { ok: true };
    },
    async adminAuditLogs(p_token, p_limit = 100) {
      if (isLive) return callRpc('rpc_admin_audit_logs', { p_token, p_limit });
      return getDemoDb().logs.slice(0, p_limit);
    }
  };
})();
