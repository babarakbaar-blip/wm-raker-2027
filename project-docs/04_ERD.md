# 04 - ERD: Struktur Database PostgreSQL

## 1. Daftar Tabel (`db/01_schema.sql`)

1. **`divisions`**
   - `code` (TEXT PK, contoh: `GA`, `EXP`, `LEG`, `FIN`, `FIS`, `DATA`, `OPS`, `BRD`, `BD`, `HR`)
   - `name` (TEXT NOT NULL)
   - `source_pdf` (TEXT)
   - `sort_order` (INT)

2. **`app_users`**
   - `id` (UUID PK)
   - `username` (TEXT UNIQUE NOT NULL — contoh: `admin`, `bod-1`, `bod-2`, `div-ga`, `div-ops`, ...)
   - `display_name` (TEXT NOT NULL)
   - `role` (TEXT CHECK `role IN ('admin', 'bod', 'divisi')`)
   - `division_code` (TEXT REFERENCES `divisions(code)` — wajib NULL untuk `admin`/`bod`, wajib terisi untuk `divisi`)
   - `pin_hash` (TEXT NOT NULL — bcrypt via `pgcrypto`)
   - `is_active` (BOOLEAN DEFAULT true)
   - `locked_until` (TIMESTAMPTZ)
   - `updated_at` (TIMESTAMPTZ)

3. **`programs`**
   - `id` (TEXT PK — contoh: `GA-01`, `OPS-05`, atau `NEW-...` / `...-S1`)
   - `division_code` (TEXT NOT NULL REFERENCES `divisions(code)`)
   - `parent_id` (TEXT REFERENCES `programs(id)` ON DELETE CASCADE — NULL jika program utama, terisi jika Sub-Program)
   - `title` (TEXT NOT NULL)
   - `category` (TEXT NOT NULL CHECK `category IN ('Sekali Jalan (One-off)', 'Recurring', 'Continuous', 'Campaign & Event')`)
   - `quarter` (TEXT CHECK `quarter IN ('', 'Q1', 'Q2', 'Q3', 'Q4')`)
   - `recur_freq` (TEXT CHECK `recur_freq IN ('', 'Every Week', 'Every Month', 'Every Quartal', 'Every Semester')`)
   - `timeline_note` (TEXT DEFAULT '')
   - `slide_ref` (TEXT DEFAULT '')
   - `objective` (TEXT NOT NULL)
   - `div_comment` (TEXT DEFAULT '')
   - `bod_status` (TEXT NOT NULL DEFAULT 'pending' CHECK `bod_status IN ('pending', 'approve', 'revisi', 'reject')`)
   - `bod_note` (TEXT DEFAULT '')
   - `decided_by` (TEXT)
   - `decided_at` (TIMESTAMPTZ)
   - `is_deleted` (BOOLEAN DEFAULT false)
   - `created_by` (TEXT)
   - `created_at` (TIMESTAMPTZ DEFAULT now())
   - `updated_at` (TIMESTAMPTZ DEFAULT now())

4. **`sessions`**
   - `token_hash` (TEXT PK — SHA-256 dari token 32-byte)
   - `user_id` (UUID REFERENCES `app_users(id)` ON DELETE CASCADE)
   - `expires_at` (TIMESTAMPTZ NOT NULL — 8 jam)
   - `created_at` (TIMESTAMPTZ DEFAULT now())

5. **`pin_attempts`**
   - `username` (TEXT NOT NULL)
   - `attempted_at` (TIMESTAMPTZ DEFAULT now())
   - `success` (BOOLEAN NOT NULL)

6. **`audit_logs`**
   - `id` (BIGSERIAL PK)
   - `actor_username` (TEXT NOT NULL)
   - `actor_role` (TEXT NOT NULL)
   - `action` (TEXT NOT NULL — `LOGIN`, `CREATE`, `UPDATE`, `DELETE`, `DECIDE`, `BULK_APPROVE`, `SET_PIN`, `UNLOCK`)
   - `entity_id` (TEXT)
   - `detail` (JSONB)
   - `created_at` (TIMESTAMPTZ DEFAULT now())
