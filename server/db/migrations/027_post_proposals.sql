ALTER TABLE post_collaborators
  ADD COLUMN can_propose INTEGER NOT NULL DEFAULT 0 CHECK (can_propose IN (0, 1));

CREATE TABLE IF NOT EXISTS post_proposals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  base_revision INTEGER NOT NULL,
  article TEXT NOT NULL CHECK (json_valid(article)),
  summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'applying', 'approved', 'rejected', 'conflict')),
  submitter_user_id INTEGER NOT NULL REFERENCES users(id),
  submitter_name TEXT NOT NULL,
  api_key_id INTEGER REFERENCES api_keys(id),
  api_key_name TEXT,
  decided_by INTEGER REFERENCES users(id),
  decided_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_post_proposals_post_status
  ON post_proposals(post_id, status, created_at DESC);
