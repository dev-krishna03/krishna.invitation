# Database SQL Schema & Row Level Security (`db/`)

This directory contains ready-to-run PostgreSQL / Supabase SQL scripts synchronized with `prisma/schema.prisma`:

1. **[schema.sql](./schema.sql)** — Creates the `pgcrypto` extension, all 19 enum types, all 38 relational tables with UUID primary key defaults, unique constraints, indexes, and foreign keys. Fully idempotent (`IF NOT EXISTS` / `duplicate_object` guards).
2. **[rls_policies.sql](./rls_policies.sql)** — Enables PostgreSQL Row Level Security (`ROW LEVEL SECURITY`) on all 38 tables, creates role/tenant helper functions (`public.is_super_admin()`, `public.is_org_member()`, `public.is_org_admin()`, `public.owns_invitation()`), defines fine-grained CRUD policies for public guests, creators, hosts, organizations, and super admins, and configures Supabase Storage bucket policies for `elements` and `guest-wishes`.
3. **[supabase_auth_trigger.sql](./supabase_auth_trigger.sql)** — Syncs new Supabase Auth users (`auth.users` from Email/Password, Magic Link, or Google OAuth) into `public.users` automatically.

## How to Apply in Supabase SQL Editor or `psql`

Run in order:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/schema.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/rls_policies.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/supabase_auth_trigger.sql
```
