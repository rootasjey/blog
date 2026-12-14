CREATE TRIGGER IF NOT EXISTS verify_user_after_email_token_consumption
AFTER UPDATE OF used_at ON email_verification_tokens
WHEN OLD.used_at IS NULL
  AND NEW.used_at IS NOT NULL
  AND NEW.expires_at > NEW.used_at
BEGIN
  UPDATE users
  SET email_verified = 1,
      updated_at = NEW.used_at
  WHERE id = NEW.user_id
    AND email = NEW.email;
END;
