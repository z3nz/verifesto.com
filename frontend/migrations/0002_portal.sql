-- The lead demo portal (PRD section 6).

-- A business we built one or more demos for. Signing clients reuse it.
CREATE TABLE leads (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  business_name TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email_source  TEXT NOT NULL DEFAULT '',  -- where we found the address
  town          TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  password_changed_at TEXT,                -- set when the lead picks their own
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One concept for a lead. Files live in R2 under demos/<id>/.
CREATE TABLE demos (
  id          TEXT PRIMARY KEY,            -- random, so it can't be guessed
  lead_id     INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,               -- "Concept A: warm and classic"
  description TEXT NOT NULL DEFAULT '',    -- one line
  cover_path  TEXT NOT NULL DEFAULT '',    -- file within the demo, e.g. cover.webp
  status      TEXT NOT NULL DEFAULT 'draft', -- draft (uploading) | live
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  published_at TEXT,
  expires_at  TEXT
);
CREATE INDEX demos_lead ON demos (lead_id, sort_order);

-- Signed-in sessions. Only a hash of the cookie value is stored.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  lead_id    INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at TEXT NOT NULL
);

-- Short-lived links that let the sandboxed demo frame load its files.
CREATE TABLE view_tokens (
  token_hash TEXT PRIMARY KEY,
  demo_id    TEXT NOT NULL REFERENCES demos(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

-- The only thing we log: who signed in, and which demo they opened.
CREATE TABLE visits (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  demo_id TEXT REFERENCES demos(id) ON DELETE SET NULL,
  kind    TEXT NOT NULL,                   -- login | view
  at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX visits_at ON visits (at);

-- Businesses that must never be contacted again. Shared with Paloma.
CREATE TABLE do_not_contact (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  business_name TEXT NOT NULL DEFAULT '',
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  reason        TEXT NOT NULL DEFAULT '',  -- e.g. 'removed their demo'
  added_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
