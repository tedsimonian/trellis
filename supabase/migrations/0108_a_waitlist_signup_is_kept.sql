CREATE TABLE waitlist_signups (
  email      text        PRIMARY KEY,
  source     text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT waitlist_signups_email_lower CHECK (email = lower(email)),
  CONSTRAINT waitlist_signups_email_length CHECK (char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT waitlist_signups_source_length CHECK (char_length(source) BETWEEN 1 AND 40)
);

ALTER TABLE waitlist_signups ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE waitlist_signups FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT ON TABLE waitlist_signups TO service_role;
