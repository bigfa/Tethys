ALTER TABLE users ADD COLUMN account_status TEXT NOT NULL DEFAULT 'active';
UPDATE users
SET account_status = CASE WHEN deactivated_at IS NULL THEN 'active' ELSE 'suspended' END;
