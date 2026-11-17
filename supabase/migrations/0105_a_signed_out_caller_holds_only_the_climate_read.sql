-- Takes back every privilege a signed-out caller holds in public except the stored climate read.
-- decisions/0121

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;

GRANT EXECUTE ON FUNCTION read_climate_cell(text) TO anon;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon;

ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

REVOKE EXECUTE ON FUNCTION
  current_profile_id(),
  trellis_name_ceiling(),
  trellis_approaching_window(),
  trellis_status_change(task_status, task_status, status_actor),
  trellis_task_window_state(task_status, timestamptz, timestamptz, timestamptz),
  task_window_state(tasks, timestamptz),
  append_only(),
  tasks_status_only(),
  crop_revisions_append_only(),
  containers_label_is_a_name(),
  garden_spaces_name_is_a_name(),
  sensors_label_is_a_name()
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  current_profile_id(),
  trellis_name_ceiling(),
  trellis_approaching_window(),
  trellis_status_change(task_status, task_status, status_actor),
  trellis_task_window_state(task_status, timestamptz, timestamptz, timestamptz),
  task_window_state(tasks, timestamptz),
  append_only(),
  tasks_status_only(),
  crop_revisions_append_only(),
  containers_label_is_a_name(),
  garden_spaces_name_is_a_name(),
  sensors_label_is_a_name()
TO authenticated, service_role, trellis_app;
