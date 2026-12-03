# 01 - BLUEPRINT: Sistem Approval Program Kerja Raker 2027

## 1. Ringkasan Arsitektur
- **Frontend:** Aplikasi web statis (HTML/CSS/JS modular tanpa build step) di folder `web/`, dipublikasikan ke GitHub Pages.
- **Backend & Database:** PostgreSQL di Supabase Free Tier.
- **Keamanan:** Browser hanya memanggil fungsi PostgreSQL `SECURITY DEFINER` melalui `supabase.rpc(...)` menggunakan `anon key`. Tabel terkunci penuh oleh RLS (`anon` tidak punya akses `SELECT/INSERT/UPDATE/DELETE` langsung).

```text
Browser (HP / Laptop BOD, Divisi, Finance)
  │  HTML/CSS/JS Statis (GitHub Pages)
  │  HTTPS RPC: rpc('rpc_...', { p_token, ... })
  ▼
Supabase PostgREST ──► Fungsi PostgreSQL SECURITY DEFINER
  │                     (Validasi token SHA-256, cek role/divisi, tulis audit_logs)
  ▼
PostgreSQL Tables (RLS aktif, akses langsung diblokir)
```

## 2. Halaman & Rute (Hash Routing)
| Rute | Halaman | Role |
|---|---|---|
| `#/` | Pilih Role / Divisi & Login PIN | Publik |
| `#/divisi` | Scorecard Divisi Sendiri (CRUD Program, Sub-Program, Q, Komentar Divisi) | `divisi` |
| `#/bod` | Dashboard Recap + Scorecard Menyeluruh 10 Divisi (Keputusan BOD) | `bod`, `admin` |
| `#/bod/timeline` | Gantt Chart Timeline Pelaksanaan (Q1–Q4 2027) | `bod`, `admin` |
| `#/admin` | Panel Admin/Finance: Kelola User/PIN, Unlock, Audit Log, Export Excel | `admin` |

## 3. Kontrak Fungsi RPC (`db/03_functions.sql` & `05_overview.sql`)
**Publik (tanpa token):**
- `rpc_ping()` → `{ ok, time }`
- `rpc_list_login_targets()` → daftar divisi & akun BOD/Admin (tanpa data program/PIN)
- `rpc_login(p_username, p_pin)` → `{ token, role, division_code, division_name, display_name, expires_at }`

**Terautentikasi (butuh `p_token`):**
- `rpc_logout(p_token)`
- `rpc_list_programs(p_token, p_filters)` → daftar program + sub-program sesuai role (`divisi` hanya divisinya; `bod`/`admin` semua 10 divisi)
- `rpc_save_program(p_token, p_payload)` → tambah atau edit program/sub-program (cek kepemilikan divisi & `expected_updated_at`)
- `rpc_delete_program(p_token, p_id)` → hapus program/sub-program + catat snapshot di `audit_logs`
- `rpc_update_div_comment(p_token, p_id, p_comment)` → simpan komentar divisi
- `rpc_update_quarter(p_token, p_id, p_quarter, p_freq)` → simpan Q1–Q4 & frekuensi recurring
- `rpc_decide_program(p_token, p_id, p_status, p_note)` → khusus `bod`/`admin`: simpan `approve` / `revisi` / `reject` + catatan BOD
- `rpc_bulk_approve_division(p_token, p_division_code)` → khusus `bod`/`admin`: approve semua item `pending` di satu divisi
- `rpc_overview(p_token)` → agregasi Dashboard Recap (total, per divisi, per kategori, per kuartal)

**Khusus Admin/Finance (`role = 'admin'`):**
- `rpc_admin_list_users(p_token)`
- `rpc_admin_set_pin(p_token, p_user_id, p_new_pin)`
- `rpc_admin_unlock_user(p_token, p_user_id)`
- `rpc_admin_audit_logs(p_token, p_limit)`
