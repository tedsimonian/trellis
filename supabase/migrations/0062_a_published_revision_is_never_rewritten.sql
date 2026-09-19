-- decisions/0001 asks which gives way when a stored crop record and today's schema
-- disagree, and keeps crop_revisions as an audit trail enforced as one.
--
-- The publisher writes with the project's secret key, which is service_role and
-- bypasses row level security, so a policy would not hold here; a row trigger is
-- not a privilege and fires for that role too.
--
-- INSERT stays open. A repair writes the revision row a published version is
-- missing, and that path is an insert.

CREATE FUNCTION crop_revisions_append_only() RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'crop_revisions is append-only: version % of crop % is already published and may not be rewritten', OLD.version, OLD.crop_id;
END;
$$;

CREATE TRIGGER crop_revisions_append_only_trg
  BEFORE UPDATE ON crop_revisions
  FOR EACH ROW EXECUTE FUNCTION crop_revisions_append_only();
