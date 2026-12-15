-- Registration uniqueness guarantees used by POST /api/drivers/register.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_ci
    ON users (LOWER(email))
    WHERE email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_driver_users_phone
    ON users (regexp_replace(phone, '[^0-9]', '', 'g'))
    WHERE role = 'driver';
