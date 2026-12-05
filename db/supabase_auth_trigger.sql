-- =============================================================================
-- Krishna Invitations ("Invitation") - Supabase Auth -> public.users Sync Trigger
-- =============================================================================
-- Run AFTER db/schema.sql and db/rls_policies.sql in your Supabase SQL Editor.
-- Automatically mirrors new Supabase Auth signups (Email, Magic Link, Google OAuth)
-- into public.users so RLS policies and Prisma relations work immediately.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  generated_code text;
  display_name text;
BEGIN
  generated_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, ''), '@', 1)
  );

  INSERT INTO public.users (
    id,
    email,
    name,
    avatar_url,
    role,
    referral_code,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    lower(COALESCE(NEW.email, NEW.id::text || '@unknown.local')),
    display_name,
    NULLIF(trim(NEW.raw_user_meta_data ->> 'avatar_url'), ''),
    'USER'::"UserRole",
    generated_code,
    COALESCE(NEW.created_at, now()),
    now()
  )
  ON CONFLICT (email) DO UPDATE SET
    id = EXCLUDED.id,
    name = COALESCE(public.users.name, EXCLUDED.name),
    avatar_url = COALESCE(public.users.avatar_url, EXCLUDED.avatar_url),
    updated_at = now();

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'auth' AND table_name = 'users'
  ) THEN
    DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION public.handle_new_auth_user();
  END IF;
END $$;
