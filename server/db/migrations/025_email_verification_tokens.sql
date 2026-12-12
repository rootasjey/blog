CREATE TRIGGER IF NOT EXISTS invalidate_email_verification_tokens_on_address_change
AFTER UPDATE OF email ON users
WHEN OLD.email <> NEW.email
BEGIN
  DELETE FROM email_verification_tokens WHERE user_id = NEW.id;
END;
