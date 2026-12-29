CREATE FUNCTION public.purge_profile_rows(p_profile uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  PERFORM set_config('trellis.allow_purge', 'on', true);
  DELETE FROM tasks WHERE garden_space_id IN (
    SELECT id FROM garden_spaces WHERE profile_id = p_profile
  );
  DELETE FROM profiles WHERE id = p_profile;
  PERFORM set_config('trellis.allow_purge', 'off', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.purge_profile(p_profile uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_caller uuid := current_profile_id();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'purge_profile needs a signed-in caller';
  END IF;
  IF p_profile IS DISTINCT FROM v_caller THEN
    RAISE EXCEPTION 'a gardener may only delete their own account';
  END IF;
  PERFORM purge_profile_rows(p_profile);
END;
$$;

CREATE FUNCTION public.forget_admin_records(p_auth_user_id uuid, p_person_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_account_ids text[] := ARRAY[p_auth_user_id::text, p_person_id::text];
BEGIN
  DELETE FROM admin_notes WHERE user_id = ANY (v_account_ids);
  DELETE FROM admin_sessions WHERE staff_id = p_auth_user_id::text;
  DELETE FROM admin_staff_roles WHERE staff_id = p_auth_user_id::text;
  UPDATE admin_audit
     SET target = 'Deleted account',
         before = NULL,
         after = NULL,
         reason = 'Removed when the account was deleted'
   WHERE target = ANY (v_account_ids);
END;
$$;

CREATE FUNCTION public.rebuild_person_of(p_auth_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
  SELECT id FROM rebuild.people WHERE auth_user_id = p_auth_user_id;
$$;

CREATE FUNCTION public.rebuild_delete_account(p_auth_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_person_id uuid := public.rebuild_person_of(p_auth_user_id);
BEGIN
  IF p_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'rebuild_delete_account needs a Supabase user id';
  END IF;
  PERFORM public.forget_admin_records(p_auth_user_id, v_person_id);
  PERFORM public.rebuild_delete_person(v_person_id);
  PERFORM public.purge_profile_rows(p_auth_user_id);
END;
$$;

REVOKE ALL ON FUNCTION public.purge_profile_rows(uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.forget_admin_records(uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.rebuild_person_of(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_delete_account(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rebuild_person_of(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_delete_account(uuid) TO service_role;
