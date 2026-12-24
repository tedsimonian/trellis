CREATE TABLE admin_sessions (
  token_hash text PRIMARY KEY,
  staff_id text NOT NULL,
  identity jsonb NOT NULL,
  opened_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_audit (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  actor_name text NOT NULL,
  action text NOT NULL,
  target text NOT NULL,
  before jsonb,
  after jsonb,
  reason text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_notes (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  author_id text NOT NULL,
  body text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_staff_roles (
  staff_id text PRIMARY KEY,
  role text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT admin_staff_roles_role_known CHECK (
    role IN ('viewer', 'support', 'billing', 'operator', 'admin')
  )
);

CREATE INDEX admin_audit_at ON admin_audit (at DESC);
CREATE INDEX admin_notes_user_id ON admin_notes (user_id);

ALTER TABLE admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_staff_roles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE admin_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE admin_audit FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE admin_notes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE admin_staff_roles FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE admin_sessions TO service_role;
GRANT SELECT, INSERT ON TABLE admin_audit TO service_role;
GRANT SELECT, INSERT ON TABLE admin_notes TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE admin_staff_roles TO service_role;
