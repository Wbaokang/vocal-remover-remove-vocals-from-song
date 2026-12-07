-- The site's own tables: the contact form's messages and the analytics
-- events. Applied with: npx wrangler d1 migrations apply DB --env preview
-- --remote (and --env production for production).
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT,
  path TEXT,
  props TEXT,
  occurred_at TEXT,
  sid TEXT
);

CREATE INDEX IF NOT EXISTS idx_shipsit
e_events_occurred_at ON shipsite_events (occurred_at);
