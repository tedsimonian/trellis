-- Test-only compatibility shim. NOT a migration, and never applied to Supabase.
--
-- Supabase supplies `auth.uid()`, which reads the signed-in user out of the
-- request's JWT claims. The probe harness runs against a plain PostgreSQL with
-- no GoTrue, so it needs the same function with the same semantics before the
-- migrations can be applied at all: `current_profile_id()` is a SQL function
-- whose body is parsed at creation time, so a missing `auth.uid()` fails the
-- migration rather than failing later.
--
-- The body below is Supabase's own definition. Keeping it identical is what
-- makes the probe results mean something: a probe that passed against a
-- different notion of "who is signed in" would prove nothing.

CREATE SCHEMA IF NOT EXISTS auth;

CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE
AS $$
  SELECT coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;

-- On Supabase the signed-in roles can already reach this function. Reproduce
-- that, or every row level security policy fails with a permission error rather
-- than with the answer the probe is testing for.
GRANT USAGE ON SCHEMA auth TO PUBLIC;
GRANT EXECUTE ON FUNCTION auth.uid() TO PUBLIC;
