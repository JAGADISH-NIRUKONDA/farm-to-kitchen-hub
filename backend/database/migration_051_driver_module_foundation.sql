-- Driver profile, availability, and verification foundation.
-- Apply after the core users table exists.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'users_user_id_role_unique'
          AND conrelid = 'users'::regclass
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT users_user_id_role_unique UNIQUE (user_id, role);
    END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS driver_profiles (
    driver_id INTEGER PRIMARY KEY,
    role VARCHAR(20) NOT NULL DEFAULT 'driver' CHECK (role = 'driver'),
    vehicle_type VARCHAR(40),
    vehicle_registration VARCHAR(20),
    license_number VARCHAR(40),
    license_expires_on DATE,
    availability_status VARCHAR(20) NOT NULL DEFAULT 'unavailable'
        CHECK (availability_status IN ('available', 'unavailable')),
    availability_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verification_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'verified', 'rejected')),
    verification_notes TEXT,
    verified_at TIMESTAMPTZ,
    verified_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT driver_profiles_verified_at_consistent CHECK (
        (verification_status = 'verified' AND verified_at IS NOT NULL)
        OR (verification_status <> 'verified' AND verified_at IS NULL)
    ),
    CONSTRAINT driver_profiles_vehicle_registration_unique UNIQUE (vehicle_registration),
    CONSTRAINT driver_profiles_license_number_unique UNIQUE (license_number),
    CONSTRAINT driver_profiles_driver_user_fk FOREIGN KEY (driver_id, role)
        REFERENCES users(user_id, role) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_driver_profiles_availability
    ON driver_profiles (availability_status, driver_id);
CREATE INDEX IF NOT EXISTS idx_driver_profiles_verification
    ON driver_profiles (verification_status, driver_id);
