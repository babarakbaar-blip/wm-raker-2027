# 05 - Security Model

Mengadopsi standar keamanan `test main`:

1. **Row Level Security (RLS) Penuh:**
   - Semua tabel mengaktifkan `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.
   - `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;` — peran `anon` dari browser sama sekali tidak bisa membaca atau menulis tabel secara langsung.
   - Browser hanya memanggil fungsi `rpc_*` yang bertipe `SECURITY DEFINER` dengan `SET search_path = public, extensions`.

2. **Autentikasi PIN & Token Sesi:**
   - PIN disimpan menggunakan `crypt(pin, gen_salt('bf', 10))` dari ekstensi `pgcrypto` (tidak pernah disimpan sebagai teks polos).
   - Login berhasil menghasilkan token acak 32 byte (`gen_random_bytes(32)`), dikirim ke browser (disimpan di `sessionStorage`), dan di database hanya disimpan hash `SHA-256`-nya. Masa berlaku sesi 8 jam.

3. **Rate Limiting & Lockout:**
   - Maksimal 5 kali percobaan PIN salah dalam 10 menit. Setelah itu akun terkunci sementara (10 menit untuk Divisi/BOD, 15 menit untuk Admin). Admin dapat membuka kunci via `rpc_admin_unlock_user`.

4. **Pemisahan Tugas (RBAC):**
   - `divisi`: hanya boleh membaca, menambah, mengedit, menghapus, dan memberi komentar pada `division_code` miliknya; tidak dapat memanggil `rpc_decide_program`.
   - `bod`: boleh membaca seluruh divisi dan memberi keputusan `approve/revisi/reject` + catatan BOD; `decided_by` mencatat `display_name` akun BOD yang memutuskan.
   - `admin`: kelola PIN, buka kunci, audit log, serta akses penuh.

5. **Anti-XSS & Anti-Formula Injection:**
   - Seluruh output teks di web di-escape (`escapeHtml`).
   - Export CSV/Excel mengawali sel berbahaya (`=`, `+`, `-`, `@`) dengan tanda kutip tunggal `'`.
