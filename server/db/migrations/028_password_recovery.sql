CREATE TABLE IF NOT EXISTS password_recovery (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email TEXT,
  token_hash TEXT UNIQUE,
  issued_at INTEGER,
  expires_at INTEGER,
  reset_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_users_email_nocase ON users(email COLLATE NOCASE);

CREATE TRIGGER IF NOT EXISTS invalidate_recovery_on_user_change
AFTER UPDATE OF email, password ON users
WHEN OLD.email <> NEW.email OR OLD.password <> NEW.password
BEGIN
  UPDATE password_recovery
  SET email = NULL, token_hash = NULL, issued_at = NULL, expires_at = NULL
  WHERE user_id = NEW.id;

  UPDATE password_recovery
  SET reset_at = CAST(strftime('%s','now') AS INTEGER) * 1000 + CAST(substr(strftime('%f','now'), 4, 3) AS INTEGER)
  WHERE user_id = NEW.id AND OLD.password <> NEW.password;
END;
