# 03 - PRD: Sistem Approval Program Kerja Raker 2027

Versi 1.0 | Bahasa UI: Indonesia | Acuan: Pola `test main`

## 1. Latar Belakang & Tujuan
Setelah Rapat Kerja (Raker) 2027, manajemen (BOD) dan tim Finance membutuhkan satu portal terpusat untuk merangkum, menjadwalkan, dan memutuskan **178 program kerja** dari **10 divisi** secara real-time, tanpa spreadsheet tersebar.

Tujuan utama:
1. Setiap divisi dapat meninjau, menambah, mengedit, menghapus program & sub-program divisinya sendiri, mengisi kuartal (`Q1–Q4`) & frekuensi (`Recurring`), serta menulis **Komentar Divisi**.
2. BOD dapat melihat seluruh 10 divisi secara menyeluruh, membaca komentar divisi, memberi keputusan (`Approve / Revisi / Reject`) + Catatan BOD, serta memantau **Dashboard Recap** dan **Gantt Chart Timeline (Q1–Q4 2027)**.
3. Finance / Admin dapat mengelola PIN & user, melihat audit log, membuka kunci akun, dan mengekspor seluruh hasil ke Excel (`.xlsx`) dan CSV.

## 2. Pengguna & Hak Akses (3 Role)
| Role | Akses & Kemampuan |
|---|---|
| **PIC Divisi** | Login dengan PIN divisi. Hanya melihat & mengelola program milik divisinya sendiri (Tambah, Edit, Hapus program & sub-program, isi Kuartal/Frekuensi, isi Komentar Divisi). Status & Catatan BOD tampil *read-only*. |
| **BOD (Approver)** | Login dengan 1 akun & PIN BOD bersama. Melihat semua 10 divisi, Dashboard Recap, Gantt Chart Timeline, memberi keputusan `Approve / Revisi / Reject`, Bulk Approve divisi, & Catatan BOD. |
| **Admin / Finance** | Login dengan Master PIN. Akses penuh: kelola PIN/user, aktif/nonaktifkan akun, buka kunci login, lihat seluruh Audit Log, tambah/edit program bila diperlukan, dan Export `.xlsx`/CSV. |

## 3. Master Data (10 Divisi & 4 Kategori)
- **10 Divisi:** General Affair *(gabungan GA & Purchasing)*, Project Expansion, Legal, Finance Accounting & Tax, Fisioterapi, Data Analyst, Operations, Brand, Business Development, Human Resources (HR).
- **4 Kategori Program:**
  1. `Sekali Jalan (One-off)` — Wajib/dapat memilih Kuartal `Q1`, `Q2`, `Q3`, atau `Q4`.
  2. `Campaign & Event` — Dapat memilih Kuartal `Q1`, `Q2`, `Q3`, atau `Q4`.
  3. `Recurring` — Dapat memilih `Start Q1–Q4` dan Frekuensi (`Every Week`, `Every Month`, `Every Quartal`, `Every Semester`).
  4. `Continuous` — Dapat memilih `Start Q1–Q4`.

## 4. Aturan Bisnis Utama
- **BR-01 (Sub-Program):** Setiap program utama dapat memiliki sub-program (`parent_id`). Sub-program mewarisi kategori induknya, memiliki kuartal/frekuensi, tujuan, komentar divisi, serta keputusan BOD tersendiri.
- **BR-02 (Segregation of Duties):** PIC Divisi tidak dapat mengubah `bod_status` maupun `bod_note`. Hanya role `bod` (atau `admin`) yang dapat memutuskan.
- **BR-03 (Optimistic Locking):** Setiap perubahan memeriksa `updated_at` untuk mencegah timpa data jika dua pengguna mengedit baris yang sama bersamaan.
- **BR-04 (Soft Delete & Audit Log):** Penghapusan program/sub-program mencatat snapshot data ke `audit_logs` agar riwayat tetap terlacak.
- **BR-05 (Keamanan PIN):** Salah PIN 5 kali dalam 10 menit mengunci akun selama 10 menit (Admin: 15 menit). Admin dapat membuka kunci secara manual.
