<!-- GENERATED FILE. DO NOT EDIT. -->
<!-- Source of truth: the SQL migrations in supabase/migrations. -->
<!-- Regenerate with: pnpm generate -->

# SQL functions

Every function the database holds, and the migration whose body is the live one. A function
is redefined by a later migration rather than edited, so the live body is in the last
migration that creates it. Dropped functions are left out. Migrations are read in file order.

| Function                             | Live body                                                                                                                     | Definitions |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `add_container`                      | [0070_a_container_says_what_it_is.sql](migrations/0070_a_container_says_what_it_is.sql)                                       | 5           |
| `add_planting`                       | [0102_a_hardening_run_never_asks_for_fewer_hours.sql](migrations/0102_a_hardening_run_never_asks_for_fewer_hours.sql)         | 6           |
| `add_sensor`                         | [0095_sensors_and_their_days.sql](migrations/0095_sensors_and_their_days.sql)                                                 | 1           |
| `add_space`                          | [0102_a_hardening_run_never_asks_for_fewer_hours.sql](migrations/0102_a_hardening_run_never_asks_for_fewer_hours.sql)         | 13          |
| `advance_planting_stage`             | [0083_a_plant_can_be_set_back_a_stage.sql](migrations/0083_a_plant_can_be_set_back_a_stage.sql)                               | 2           |
| `append_only`                        | [0026_what_a_plant_looks_like.sql](migrations/0026_what_a_plant_looks_like.sql)                                               | 3           |
| `archive_container`                  | [0071_the_last_container_can_go.sql](migrations/0071_the_last_container_can_go.sql)                                           | 2           |
| `archive_garden_space`               | [0037_before_something_is_gone.sql](migrations/0037_before_something_is_gone.sql)                                             | 1           |
| `close_open_tasks_of_rested`         | [0092_a_paused_space_closes_its_open_tasks.sql](migrations/0092_a_paused_space_closes_its_open_tasks.sql)                     | 1           |
| `containers_label_is_a_name`         | [0061_a_name_a_caption_can_hold.sql](migrations/0061_a_name_a_caption_can_hold.sql)                                           | 1           |
| `create_garden`                      | [0103_a_stored_cell_takes_the_days_it_lacks.sql](migrations/0103_a_stored_cell_takes_the_days_it_lacks.sql)                   | 7           |
| `crop_revisions_append_only`         | [0062_a_published_revision_is_never_rewritten.sql](migrations/0062_a_published_revision_is_never_rewritten.sql)               | 1           |
| `current_profile_id`                 | [0002_roles_and_identity.sql](migrations/0002_roles_and_identity.sql)                                                         | 1           |
| `end_planting`                       | [0078_a_plant_keeps_the_night_the_frost_ended_it.sql](migrations/0078_a_plant_keeps_the_night_the_frost_ended_it.sql)         | 3           |
| `ensure_profile`                     | [0008_profile_creation_and_agent_runs.sql](migrations/0008_profile_creation_and_agent_runs.sql)                               | 1           |
| `garden_spaces_name_is_a_name`       | [0061_a_name_a_caption_can_hold.sql](migrations/0061_a_name_a_caption_can_hold.sql)                                           | 1           |
| `locations_stamp_move`               | [0106_a_moved_garden_drops_the_old_place_rain.sql](migrations/0106_a_moved_garden_drops_the_old_place_rain.sql)               | 1           |
| `promote_candidate`                  | [0089_a_card_can_be_its_headline_alone.sql](migrations/0089_a_card_can_be_its_headline_alone.sql)                             | 3           |
| `purge_profile`                      | [0037_before_something_is_gone.sql](migrations/0037_before_something_is_gone.sql)                                             | 2           |
| `read_climate_cell`                  | [0103_a_stored_cell_takes_the_days_it_lacks.sql](migrations/0103_a_stored_cell_takes_the_days_it_lacks.sql)                   | 2           |
| `record_answer`                      | [0088_a_done_can_say_every_day.sql](migrations/0088_a_done_can_say_every_day.sql)                                             | 2           |
| `record_notification`                | [0016_notifications.sql](migrations/0016_notifications.sql)                                                                   | 1           |
| `record_rest_offer`                  | [0039_a_bed_can_rest.sql](migrations/0039_a_bed_can_rest.sql)                                                                 | 1           |
| `record_rest_while_away`             | [0044_resting_one_container_and_coming_back.sql](migrations/0044_resting_one_container_and_coming_back.sql)                   | 1           |
| `register_push_device`               | [0012_purpose_time_budget_and_reach.sql](migrations/0012_purpose_time_budget_and_reach.sql)                                   | 1           |
| `remove_planting`                    | [0090_a_removed_ended_plant_stays_removed.sql](migrations/0090_a_removed_ended_plant_stays_removed.sql)                       | 2           |
| `remove_sensor`                      | [0095_sensors_and_their_days.sql](migrations/0095_sensors_and_their_days.sql)                                                 | 1           |
| `rename_sensor`                      | [0095_sensors_and_their_days.sql](migrations/0095_sensors_and_their_days.sql)                                                 | 1           |
| `resume_planting`                    | [0093_an_ending_can_be_undone.sql](migrations/0093_an_ending_can_be_undone.sql)                                               | 1           |
| `sensors_label_is_a_name`            | [0095_sensors_and_their_days.sql](migrations/0095_sensors_and_their_days.sql)                                                 | 1           |
| `set_container_already_filled`       | [0036_whether_a_container_is_already_filled.sql](migrations/0036_whether_a_container_is_already_filled.sql)                   | 1           |
| `set_container_label`                | [0025_what_a_gardener_calls_a_bed.sql](migrations/0025_what_a_gardener_calls_a_bed.sql)                                       | 1           |
| `set_container_quantity`             | [0040_what_a_space_lets_you_change.sql](migrations/0040_what_a_space_lets_you_change.sql)                                     | 1           |
| `set_container_resting`              | [0092_a_paused_space_closes_its_open_tasks.sql](migrations/0092_a_paused_space_closes_its_open_tasks.sql)                     | 2           |
| `set_container_size`                 | [0068_a_container_nobody_has_measured.sql](migrations/0068_a_container_nobody_has_measured.sql)                               | 3           |
| `set_container_type`                 | [0097_a_container_can_change_its_type.sql](migrations/0097_a_container_can_change_its_type.sql)                               | 1           |
| `set_digest_preference`              | [0016_notifications.sql](migrations/0016_notifications.sql)                                                                   | 1           |
| `set_ending_awaits_answer`           | [0093_an_ending_can_be_undone.sql](migrations/0093_an_ending_can_be_undone.sql)                                               | 1           |
| `set_greenhouse_heating`             | [0079_a_greenhouse_says_whether_it_is_heated.sql](migrations/0079_a_greenhouse_says_whether_it_is_heated.sql)                 | 1           |
| `set_greenhouse_thermometer`         | [0040_what_a_space_lets_you_change.sql](migrations/0040_what_a_space_lets_you_change.sql)                                     | 1           |
| `set_greenhouse_ventilation`         | [0040_what_a_space_lets_you_change.sql](migrations/0040_what_a_space_lets_you_change.sql)                                     | 1           |
| `set_hardening_progress`             | [0102_a_hardening_run_never_asks_for_fewer_hours.sql](migrations/0102_a_hardening_run_never_asks_for_fewer_hours.sql)         | 3           |
| `set_job_done`                       | [0030_a_job_done_once_stays_done.sql](migrations/0030_a_job_done_once_stays_done.sql)                                         | 1           |
| `set_notification_preferences`       | [0051_every_notification_is_the_gardeners_to_answer.sql](migrations/0051_every_notification_is_the_gardeners_to_answer.sql)   | 1           |
| `set_planting_container`             | [0081_a_plant_can_change_space.sql](migrations/0081_a_plant_can_change_space.sql)                                             | 2           |
| `set_planting_empty_handed_pickings` | [0038_when_a_crop_is_finished.sql](migrations/0038_when_a_crop_is_finished.sql)                                               | 1           |
| `set_planting_quantity`              | [0022_changing_a_bed_and_its_plants.sql](migrations/0022_changing_a_bed_and_its_plants.sql)                                   | 1           |
| `set_planting_raised_under_cover`    | [0024_how_a_planting_was_started.sql](migrations/0024_how_a_planting_was_started.sql)                                         | 1           |
| `set_planting_shade_up`              | [0032_what_the_shade_is_standing_until.sql](migrations/0032_what_the_shade_is_standing_until.sql)                             | 1           |
| `set_planting_sown`                  | [0023_a_seed_in_the_ground.sql](migrations/0023_a_seed_in_the_ground.sql)                                                     | 1           |
| `set_planting_still_picking`         | [0038_when_a_crop_is_finished.sql](migrations/0038_when_a_crop_is_finished.sql)                                               | 1           |
| `set_planting_unsown`                | [0084_a_changed_answer_steps_the_plant_back.sql](migrations/0084_a_changed_answer_steps_the_plant_back.sql)                   | 1           |
| `set_planting_watered`               | [0031_what_the_gardener_did_on_the_day.sql](migrations/0031_what_the_gardener_did_on_the_day.sql)                             | 1           |
| `set_planting_watered_back`          | [0084_a_changed_answer_steps_the_plant_back.sql](migrations/0084_a_changed_answer_steps_the_plant_back.sql)                   | 1           |
| `set_space_grow_light`               | [0077_an_indoor_space_gets_a_grow_light_and_a_window.sql](migrations/0077_an_indoor_space_gets_a_grow_light_and_a_window.sql) | 1           |
| `set_space_name`                     | [0025_what_a_gardener_calls_a_bed.sql](migrations/0025_what_a_gardener_calls_a_bed.sql)                                       | 1           |
| `set_space_place`                    | [0103_a_stored_cell_takes_the_days_it_lacks.sql](migrations/0103_a_stored_cell_takes_the_days_it_lacks.sql)                   | 3           |
| `set_space_purpose`                  | [0022_changing_a_bed_and_its_plants.sql](migrations/0022_changing_a_bed_and_its_plants.sql)                                   | 1           |
| `set_space_resting`                  | [0092_a_paused_space_closes_its_open_tasks.sql](migrations/0092_a_paused_space_closes_its_open_tasks.sql)                     | 3           |
| `set_space_sun`                      | [0054_a_bed_nobody_has_watched.sql](migrations/0054_a_bed_nobody_has_watched.sql)                                             | 2           |
| `set_still_tending`                  | [0039_a_bed_can_rest.sql](migrations/0039_a_bed_can_rest.sql)                                                                 | 1           |
| `set_supply_mark`                    | [0028_what_the_gardener_already_has.sql](migrations/0028_what_the_gardener_already_has.sql)                                   | 1           |
| `set_task_status`                    | [0046_a_gardener_writes_no_diary_line.sql](migrations/0046_a_gardener_writes_no_diary_line.sql)                               | 3           |
| `set_time_budget`                    | [0053_how_much_time_a_gardener_will_give.sql](migrations/0053_how_much_time_a_gardener_will_give.sql)                         | 2           |
| `set_time_investment`                | [0053_how_much_time_a_gardener_will_give.sql](migrations/0053_how_much_time_a_gardener_will_give.sql)                         | 1           |
| `set_unit_preferences`               | [0035_the_units_a_gardener_chose.sql](migrations/0035_the_units_a_gardener_chose.sql)                                         | 1           |
| `task_window_state`                  | [0005_tasks_immutability.sql](migrations/0005_tasks_immutability.sql)                                                         | 1           |
| `tasks_status_only`                  | [0081_a_plant_can_change_space.sql](migrations/0081_a_plant_can_change_space.sql)                                             | 2           |
| `time_investment_for_band`           | [0053_how_much_time_a_gardener_will_give.sql](migrations/0053_how_much_time_a_gardener_will_give.sql)                         | 1           |
| `trellis_approaching_window`         | [0060_the_approaching_window_is_one_number.sql](migrations/0060_the_approaching_window_is_one_number.sql)                     | 1           |
| `trellis_name_ceiling`               | [0061_a_name_a_caption_can_hold.sql](migrations/0061_a_name_a_caption_can_hold.sql)                                           | 1           |
| `trellis_status_change`              | [0015_promotion_and_the_written_diary.sql](migrations/0015_promotion_and_the_written_diary.sql)                               | 1           |
| `trellis_task_window_state`          | [0060_the_approaching_window_is_one_number.sql](migrations/0060_the_approaching_window_is_one_number.sql)                     | 2           |
| `unend_planting`                     | [0093_an_ending_can_be_undone.sql](migrations/0093_an_ending_can_be_undone.sql)                                               | 1           |
| `unset_job_done`                     | [0084_a_changed_answer_steps_the_plant_back.sql](migrations/0084_a_changed_answer_steps_the_plant_back.sql)                   | 1           |
