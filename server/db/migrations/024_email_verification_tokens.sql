CREATE TABLE email_verification_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_email_verification_tokens_user_id
  ON email_verification_tokens(user_id);

CREATE TRIGGER invalidate_email_verification_tokens_on_address_change
AFTER UPDATE OF email ON users
WHEN OLD.email <> NEW.email
BEGIN
  DELETE FROM email_verification_tokens WHERE user_id = NEW.id;
END;
