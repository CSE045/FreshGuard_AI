DO $$
BEGIN
    IF to_regclass('public.users') IS NOT NULL THEN
        ALTER TABLE users ADD COLUMN IF NOT EXISTS email_notifications boolean;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS expiry_notifications boolean;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS recipe_suggestions boolean;

        UPDATE users
        SET email_notifications = COALESCE(email_notifications, TRUE),
            expiry_notifications = COALESCE(expiry_notifications, TRUE),
            recipe_suggestions = COALESCE(recipe_suggestions, TRUE);

        ALTER TABLE users ALTER COLUMN email_notifications SET DEFAULT TRUE;
        ALTER TABLE users ALTER COLUMN expiry_notifications SET DEFAULT TRUE;
        ALTER TABLE users ALTER COLUMN recipe_suggestions SET DEFAULT TRUE;

        ALTER TABLE users ALTER COLUMN email_notifications SET NOT NULL;
        ALTER TABLE users ALTER COLUMN expiry_notifications SET NOT NULL;
        ALTER TABLE users ALTER COLUMN recipe_suggestions SET NOT NULL;
    END IF;
END $$;