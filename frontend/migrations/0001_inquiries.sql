-- Project inquiries from the storybook form on the home page.
CREATE TABLE inquiries (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name     TEXT    NOT NULL,
  email         TEXT    NOT NULL,
  phone         TEXT    NOT NULL DEFAULT '',
  company       TEXT    NOT NULL DEFAULT '',
  vision        TEXT    NOT NULL,
  nda_requested INTEGER NOT NULL DEFAULT 0,
  -- 'sent', 'failed' or 'off' (no email provider configured), per email
  notify_status  TEXT   NOT NULL DEFAULT 'pending',
  confirm_status TEXT   NOT NULL DEFAULT 'pending',
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX inquiries_created_at ON inquiries (created_at);
