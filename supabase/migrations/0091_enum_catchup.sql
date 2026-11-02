-- Catches a database that applied 0001_enums.sql early up with the enum labels added since.
-- GENERATED FILE. DO NOT EDIT. Source of truth: data/enums/*.yaml, written once by pnpm generate.
-- What a catch-up is: tools/codegen/README.md

-- Why a status changed. Enumerated rather than free text because the cancel rate is a tracked
-- metric with a threshold, and a string reason cannot be counted. The human sentence lives beside
-- it in `reason_detail`, which nothing branches on.
ALTER TYPE status_reason ADD VALUE IF NOT EXISTS 'space_rested' AFTER 'space_archived';
