-- Leads reachable only on Facebook sign in with a username instead of an
-- email, and every account can carry Paloma's slug for the lead (ref).
-- SQLite can't relax NOT NULL in place, so leads and do_not_contact are
-- rebuilt. Both were empty when this was written (2026-12-20). Note that
-- dropping a table fires ON DELETE CASCADE on its children.
PRAGMA defer_foreign_keys = true;

CREATE TABLE leads_new (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  business_name TEXT NOT NULL,
  email         TEXT UNIQUE COLLATE NOCASE,      -- published email, if there is one
  username      TEXT UNIQUE COLLATE NOCASE,      -- for leads without an email
  ref           TEXT UNIQUE,                     -- Paloma's slug for this lead
  facebook      TEXT NOT NULL DEFAULT '',        -- their Facebook page, if that's how we reach them
  email_source  TEXT NOT NULL DEFAULT '',
  town          TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  password_changed_at TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (email IS NOT NULL OR username IS NOT NULL)
);
INSERT INTO leads_new (id, business_name, email, email_source, town, password_hash, password_changed_at, created_at)
  SELECT id, business_name, email, email_source, town, password_hash, password_changed_at, created_at FROM leads;
DROP TABLE leads;
ALTER TABLE leads_new RENAME TO leads;

CREATE TABLE do_not_contact_new (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  business_name TEXT NOT NULL DEFAULT '',
  email         TEXT UNIQUE COLLATE NOCASE,
  facebook      TEXT UNIQUE,
  ref           TEXT UNIQUE,                     -- Paloma's slug
  reason        TEXT NOT NULL DEFAULT '',
  added_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (email IS NOT NULL OR facebook IS NOT NULL OR ref IS NOT NULL)
);
INSERT INTO do_not_contact_new (id, business_name, email, reason, added_at)
  SELECT id, business_name, email, reason, added_at FROM do_not_contact;
DROP TABLE do_not_contact;
ALTER TABLE do_not_contact_new RENAME TO do_not_contact;
