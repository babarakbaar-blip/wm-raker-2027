# WM Center — Sistem Approval Program Kerja Raker 2027

Aplikasi web statis + PostgreSQL (Supabase) untuk mengelola review dan keputusan Board of Directors (BOD) atas 178 program kerja Raker 2027 dari 11 divisi, dengan pemisahan hak akses **BOD (Approver)**, **Admin / Finance**, dan **PIC Divisi**.

## Arsitektur Folder

```text
raker-approval-2027/
├── .github/
│   └── workflows/
│       ├── deploy-pages.yml          # Auto-deploy folder web/ ke GitHub Pages
│       └── keepalive.yml             # Ping berkala agar Supabase free-tier tidak tidur
├── db/                               # Skrip PostgreSQL Supabase (dijalankan berurutan)
│   ├── 01_schema.sql                 # Tabel: divisions, app_users, programs, decisions, audit_logs, sessions
│   ├── 02_seed_master.sql            # Seed 11 divisi & 5 kategori program
│   ├── 02b_seed_programs.sql         # Seed 178 program kerja Raker 2027 hasil ekstraksi 11 PDF
│   ├── 03_functions.sql              # Seluruh fungsi RPC (SECURITY DEFINER) untuk login, review, keputusan, log, export
│   ├── 04_security.sql               # Row Level Security (RLS) aktif & pencabutan akses tabel langsung dari anon
│   ├── 05_overview.sql               # Fungsi agregasi Dashboard Recap (per divisi, per kategori, per status BOD)
│   ├── 06_bootstrap.sql              # Set PIN awal Admin, BOD, dan PIC Divisi (jangan isi PIN produksi di repo)
│   └── 99_test_seed.sql              # Data dummy untuk pengujian terisolasi
├── project-docs/                     # Dokumentasi arsitektur & panduan (tidak dipublikasikan ke web)
│   ├── 01_BLUEPRINT.md               # Arsitektur sistem, alur data, kontrak RPC
│   ├── 03_PRD.md                     # Kebutuhan produk, cerita pengguna (BOD, Finance, Divisi), aturan bisnis
│   ├── 04_ERD.md                     # Struktur tabel, relasi, dan indeks database
│   ├── 05_SECURITY_MODEL.md          # Model token SHA-256, RBAC 3 role, rate-limit PIN, audit trail
│   └── 08_SETUP_GUIDE.md             # Panduan langkah demi langkah setup Supabase & GitHub Pages untuk non-IT
├── tests/                            # Pengujian otomatis & rekonsiliasi
│   ├── js/                           # Unit test utilitas & validasi frontend
│   ├── sql/                          # Uji keamanan RLS, RPC, dan rekonsiliasi angka dashboard
│   ├── rest_security_check.ps1       # Uji keamanan endpoint REST Supabase
│   └── run_db_tests.ps1              # Runner uji database
├── tools/                            # Utilitas operasional Finance/Admin
│   ├── backup.ps1                    # Backup database berkala
│   ├── backup_excel.mjs              # Export snapshot data ke Excel
│   └── serve.mjs                     # Web server lokal sederhana untuk uji coba di PC
└── web/                              # Satu-satunya folder yang dipublikasikan ke GitHub Pages
    ├── .nojekyll
    ├── index.html                    # Entry point SPA (hash routing)
    ├── config.js                     # Konfigurasi SUPABASE_URL & SUPABASE_ANON_KEY
    ├── assets/                       # Logo WM Center (navy/white) & favicon
    ├── css/
    │   ├── tokens.css                # Variabel warna WM Center (#0E234E, #2051B4, #EF8422)
    │   ├── components.css            # Komponen UI (tombol, badge, modal, tabel, scorecard)
    │   └── app.css                   # Layout utama & responsive mobile/desktop
    ├── js/
    │   ├── app.js                    # Bootstrap & inisialisasi aplikasi
    │   ├── api.js                    # Wrapper pemanggilan RPC Supabase & pemetaan error Indonesia
    │   ├── router.js                 # Hash router (#/, #/bod, #/divisi/:code, #/admin)
    │   ├── session.js                # Manajemen token sesi di sessionStorage
    │   ├── store.js                  # Cache master data & state filter
    │   ├── utils.js                  # Helper format tanggal WIB, escapeHTML, debounce
    │   ├── excel.js                  # Export hasil keputusan BOD ke .xlsx (SheetJS) & CSV
    │   ├── ui/                       # Komponen UI reusable (shell, pin-pad, dialog, toast, charts)
    │   └── views/                    # Halaman per role (login, bod-dashboard, bod-scorecard, divisi-view, admin-*)
    └── vendor/
        ├── xlsx.full.min.js          # Library SheetJS untuk export Excel di browser
        └── xlsx.LICENSE.txt
```
