INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('journal-photos', 'journal-photos', false, 4194304, ARRAY['image/jpeg']);

ALTER TABLE rebuild.journal_photos
  ADD COLUMN task_id uuid REFERENCES rebuild.journal_tasks (id) ON DELETE SET NULL,
  ADD COLUMN uploaded_at timestamptz;

CREATE INDEX rebuild_journal_photos_person_id ON rebuild.journal_photos (person_id);
CREATE INDEX rebuild_journal_photos_task_id ON rebuild.journal_photos (task_id);

CREATE FUNCTION rebuild.journal_photo_json(p_photo_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
AS $$
  SELECT jsonb_build_object(
    'id', photo.id,
    'local_date', day.local_date,
    'task_id', photo.task_id,
    'taken_at', photo.taken_at
  )
  FROM rebuild.journal_photos AS photo
  JOIN rebuild.journal_days AS day ON day.id = photo.day_id
  WHERE photo.id = p_photo_id;
$$;

CREATE FUNCTION public.rebuild_claim_journal_photo(
  p_person_id uuid,
  p_photo_id uuid,
  p_local_date date,
  p_task_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
DECLARE
  v_day uuid;
  v_photo rebuild.journal_photos%ROWTYPE;
BEGIN
  IF p_task_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM rebuild.journal_tasks AS task
    JOIN rebuild.journal_days AS day ON day.id = task.day_id
    WHERE task.id = p_task_id
      AND task.person_id = p_person_id
      AND day.local_date = p_local_date
  ) THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_photo FROM rebuild.journal_photos WHERE id = p_photo_id;
  IF v_photo.id IS NOT NULL AND v_photo.person_id <> p_person_id THEN
    RETURN NULL;
  END IF;
  IF v_photo.id IS NULL THEN
    INSERT INTO rebuild.journal_days (person_id, local_date)
    VALUES (p_person_id, p_local_date)
    ON CONFLICT (person_id, local_date) DO NOTHING;
    SELECT id INTO v_day
    FROM rebuild.journal_days
    WHERE person_id = p_person_id AND local_date = p_local_date;
    INSERT INTO rebuild.journal_photos (id, day_id, person_id, task_id, storage_path)
    VALUES (
      p_photo_id, v_day, p_person_id, p_task_id,
      p_person_id::text || '/' || p_photo_id::text || '.jpg'
    )
    ON CONFLICT (id) DO NOTHING;
    SELECT * INTO v_photo
    FROM rebuild.journal_photos
    WHERE id = p_photo_id AND person_id = p_person_id;
    IF v_photo.id IS NULL THEN
      RETURN NULL;
    END IF;
  END IF;
  RETURN jsonb_build_object(
    'storage_path', v_photo.storage_path,
    'uploaded', v_photo.uploaded_at IS NOT NULL,
    'photo', rebuild.journal_photo_json(v_photo.id)
  );
END;
$$;

CREATE FUNCTION public.rebuild_journal_photo_uploaded(p_person_id uuid, p_photo_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  UPDATE rebuild.journal_photos
  SET uploaded_at = now()
  WHERE id = p_photo_id AND person_id = p_person_id;
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.rebuild_list_journal_photos(p_person_id uuid, p_local_date date)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(rebuild.journal_photo_json(photo.id) ORDER BY day.local_date, photo.taken_at)
    FROM rebuild.journal_photos AS photo
    JOIN rebuild.journal_days AS day ON day.id = photo.day_id
    WHERE photo.person_id = p_person_id
      AND photo.uploaded_at IS NOT NULL
      AND (p_local_date IS NULL OR day.local_date = p_local_date)
  ), '[]'::jsonb);
END;
$$;

CREATE FUNCTION public.rebuild_journal_photo_path(p_person_id uuid, p_photo_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  RETURN (
    SELECT storage_path
    FROM rebuild.journal_photos
    WHERE id = p_photo_id AND person_id = p_person_id
  );
END;
$$;

CREATE FUNCTION public.rebuild_journal_photo_paths(p_person_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(storage_path)
    FROM rebuild.journal_photos
    WHERE person_id = p_person_id
  ), '[]'::jsonb);
END;
$$;

CREATE FUNCTION public.rebuild_delete_journal_photo(p_person_id uuid, p_photo_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = rebuild, public, pg_temp
AS $$
BEGIN
  DELETE FROM rebuild.journal_photos WHERE id = p_photo_id AND person_id = p_person_id;
END;
$$;

REVOKE ALL ON FUNCTION rebuild.journal_photo_json(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_claim_journal_photo(uuid, uuid, date, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_journal_photo_uploaded(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_list_journal_photos(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_journal_photo_path(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_journal_photo_paths(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rebuild_delete_journal_photo(uuid, uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION rebuild.journal_photo_json(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_claim_journal_photo(uuid, uuid, date, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_journal_photo_uploaded(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_list_journal_photos(uuid, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_journal_photo_path(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_journal_photo_paths(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.rebuild_delete_journal_photo(uuid, uuid) TO service_role;
