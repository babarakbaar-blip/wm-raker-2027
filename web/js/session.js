window.WMSession = {
  KEY: 'wm_raker_2027_session',
  get() {
    try {
      const raw = sessionStorage.getItem(this.KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (s.expires_at && new Date(s.expires_at) <= new Date()) {
        this.clear();
        return null;
      }
      return s;
    } catch (e) {
      return null;
    }
  },
  set(sess) {
    sessionStorage.setItem(this.KEY, JSON.stringify(sess));
  },
  clear() {
    sessionStorage.removeItem(this.KEY);
  },
  token() {
    const s = this.get();
    return s ? s.token : null;
  }
};
