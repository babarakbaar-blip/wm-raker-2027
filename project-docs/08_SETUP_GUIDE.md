# 08 - Panduan Setup Langkah demi Langkah (Untuk Staf Finance)

Aplikasi ini bisa langsung dicoba secara offline (**Mode Demo**) dengan membuka `web/index.html` di browser. Agar seluruh divisi dan BOD bisa mengakses & menyimpan keputusan secara online bersama-sama, ikuti 4 langkah berikut:

## Langkah 1: Buat Database Gratis di Supabase
1. Buka [supabase.com](https://supabase.com) dan daftar/login (gratis).
2. Klik **New Project**, beri nama mis. `wm-raker-2027`, pilih region **Singapore**, buat password database, lalu tunggu ±2 menit sampai aktif.
3. Di menu kiri, buka **SQL Editor** → **New query**.

## Langkah 2: Jalankan Skrip SQL Secara Berurutan
Salin dan jalankan isi file di folder `db/` **satu per satu** sesuai urutan nomor:
1. `db/01_schema.sql` (buat tabel)
2. `db/04_security.sql` (kunci akses langsung & buat fungsi token)
3. `db/02_seed_master.sql` (isi 10 divisi)
4. `db/02b_seed_programs.sql` (isi 178 program kerja Raker 2027)
5. `db/03_functions.sql` (buat seluruh fungsi login, edit, approval, admin)
6. `db/05_overview.sql` (buat fungsi ringkasan dashboard)
7. `db/06_bootstrap.sql` (buat akun & PIN awal — **segera ubah PIN setelah login sebagai Admin!**)

*(Opsional)* Jalankan `tests/sql/verify_seed.sql` untuk memastikan hasil menunjukkan `OK: 10 divisions, 178 programs, 6 tables with RLS`.

## Langkah 3: Hubungkan Web ke Supabase
1. Di Supabase, buka **Project Settings** (ikon gerigi) → **API**.
2. Salin **Project URL** dan **anon public key**.
3. Buka file `web/config.js` dengan Notepad, lalu ganti `YOUR_SUPABASE_URL` dan `YOUR_SUPABASE_ANON_KEY` dengan nilai yang disalin tadi, lalu simpan.

## Langkah 4: Publikasikan ke GitHub Pages (Gratis)
1. Buat repository baru di GitHub (mis. `wm-raker-2027`).
2. Unggah seluruh isi folder `raker-approval-2027` ke branch `main`.
3. Di GitHub, buka **Settings** → **Pages** → pada bagian **Build and deployment**, pilih **Source: GitHub Actions**.
4. Dalam 1–2 menit, tautan web aktif akan muncul dan siap dibagikan ke BOD dan 10 Divisi.
5. Login pertama kali sebagai **Admin Finance** (PIN awal `123456`), lalu buka menu **Admin & Log** untuk mengganti PIN Admin, BOD, dan setiap Divisi.
