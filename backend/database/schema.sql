-- Farm-to-Kitchen Direct Sourcing Hub PostgreSQL Schema
-- Localized for Namburu, Mangalagiri, Tenali & Guntur, India
-- Supports INR currency, kg weights, bilingual English/Telugu names,
-- username/password authentication, multi-farmer split UPI payouts, and cold-chain tracking.

DROP TABLE IF EXISTS cart_items CASCADE;
DROP TABLE IF EXISTS payouts CASCADE;
DROP TABLE IF EXISTS deliveries CASCADE;
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS produce_listings CASCADE;
DROP TABLE IF EXISTS daily_metrics_history CASCADE;
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    name_te VARCHAR(160),
    username VARCHAR(80) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('kitchen', 'farmer', 'driver', 'admin')),
    phone VARCHAR(20) NOT NULL DEFAULT '+91 90000 00000',
    village_or_area VARCHAR(120) NOT NULL,
    village_te VARCHAR(120),
    business_name VARCHAR(160),
    upi_id VARCHAR(120),
    gstin VARCHAR(25),
    address TEXT,
    latitude DOUBLE PRECISION CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION CHECK (longitude BETWEEN -180 AND 180),
    city VARCHAR(100),
    district VARCHAR(100),
    state VARCHAR(100),
    distance_km NUMERIC(5,1) NOT NULL DEFAULT 12.0,
    rating NUMERIC(3,2) NOT NULL DEFAULT 4.85,
    verified BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE produce_listings (
    id SERIAL PRIMARY KEY,
    farmer_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    name_en VARCHAR(120) NOT NULL,
    name_te VARCHAR(160) NOT NULL,
    category VARCHAR(40) NOT NULL CHECK (category IN ('Leafy Greens', 'Vegetables', 'Root Veg', 'Fruits', 'Spices')),
    unit VARCHAR(20) NOT NULL DEFAULT 'kg',
    available_kg NUMERIC(10,2) NOT NULL CHECK (available_kg >= 0),
    initial_kg NUMERIC(10,2) NOT NULL CHECK (initial_kg >= 0),
    price_per_kg NUMERIC(10,2) NOT NULL CHECK (price_per_kg > 0),
    mandi_price_per_kg NUMERIC(10,2) NOT NULL CHECK (mandi_price_per_kg > 0),
    freshness_score INTEGER NOT NULL DEFAULT 98 CHECK (freshness_score BETWEEN 1 AND 100),
    harvest_date DATE NOT NULL DEFAULT CURRENT_DATE,
    harvested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_organic BOOLEAN NOT NULL DEFAULT TRUE,
    grade VARCHAR(10) NOT NULL DEFAULT 'A+',
    min_order_kg NUMERIC(6,2) NOT NULL DEFAULT 5.0,
    crop_icon VARCHAR(40) NOT NULL DEFAULT 'sprout',
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'sold_out', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    order_code VARCHAR(30) UNIQUE NOT NULL,
    kitchen_id INTEGER NOT NULL REFERENCES users(user_id),
    driver_id INTEGER REFERENCES users(user_id),
    delivery_slot VARCHAR(50) NOT NULL DEFAULT '6:00 AM - 9:00 AM',
    delivery_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(30) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Harvested', 'Quality Checked', 'In Transit', 'Delivered')),
    subtotal_inr NUMERIC(12,2) NOT NULL,
    gst_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
    delivery_fee_inr NUMERIC(10,2) NOT NULL DEFAULT 0,
    total_inr NUMERIC(12,2) NOT NULL,
    mandi_savings_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_weight_kg NUMERIC(10,2) NOT NULL,
    farmer_ready BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    produce_id INTEGER NOT NULL REFERENCES produce_listings(id),
    farmer_id INTEGER NOT NULL REFERENCES users(user_id),
    crop_name_en VARCHAR(120) NOT NULL,
    crop_name_te VARCHAR(160) NOT NULL,
    quantity_kg NUMERIC(10,2) NOT NULL CHECK (quantity_kg > 0),
    weighed_kg NUMERIC(10,2),
    unit_price_inr NUMERIC(10,2) NOT NULL,
    mandi_price_inr NUMERIC(10,2) NOT NULL,
    line_total_inr NUMERIC(12,2) NOT NULL,
    farmer_ready BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE deliveries (
    id SERIAL PRIMARY KEY,
    order_id INTEGER UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    driver_id INTEGER REFERENCES users(user_id),
    assignment_status VARCHAR(20) NOT NULL DEFAULT 'unassigned'
        CHECK (assignment_status IN ('unassigned', 'assigned', 'completed')),
    assigned_at TIMESTAMPTZ,
    assigned_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    pickup_status VARCHAR(30)
        CHECK (pickup_status IN ('ASSIGNED', 'ARRIVED_AT_FARM', 'PICKUP_IN_PROGRESS', 'PICKED_UP')),
    pickup_status_updated_at TIMESTAMPTZ,
    delivery_status VARCHAR(30)
        CHECK (delivery_status IN ('PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION', 'DELIVERED')),
    delivery_status_updated_at TIMESTAMPTZ,
    route_name VARCHAR(140) NOT NULL,
    crate_code VARCHAR(40) NOT NULL,
    cold_chain_temp_c NUMERIC(4,1) NOT NULL DEFAULT 5.4,
    expected_weight_kg NUMERIC(10,2) NOT NULL,
    actual_pickup_weight_kg NUMERIC(10,2),
    pickup_verified BOOLEAN NOT NULL DEFAULT FALSE,
    pickup_verified_at TIMESTAMPTZ,
    dropoff_verified BOOLEAN NOT NULL DEFAULT FALSE,
    dropoff_photo_ref VARCHAR(255),
    dropoff_verified_at TIMESTAMPTZ,
    driver_notes TEXT
);

CREATE INDEX idx_deliveries_assignment_status ON deliveries (assignment_status, order_id);

CREATE TABLE delivery_pickup_status_history (
    id BIGSERIAL PRIMARY KEY,
    delivery_id INTEGER NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
    driver_id INTEGER NOT NULL REFERENCES users(user_id),
    changed_by INTEGER NOT NULL REFERENCES users(user_id),
    status VARCHAR(30) NOT NULL
        CHECK (status IN ('ASSIGNED', 'ARRIVED_AT_FARM', 'PICKUP_IN_PROGRESS', 'PICKED_UP')),
    notes VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_delivery_pickup_history_delivery_time
    ON delivery_pickup_status_history (delivery_id, created_at, id);

CREATE TABLE delivery_status_history (
    id BIGSERIAL PRIMARY KEY,
    delivery_id INTEGER NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
    previous_status VARCHAR(30)
        CHECK (previous_status IS NULL OR previous_status IN ('PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION', 'DELIVERED')),
    new_status VARCHAR(30) NOT NULL
        CHECK (new_status IN ('PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION', 'DELIVERED')),
    updated_by INTEGER NOT NULL REFERENCES users(user_id),
    notes VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_delivery_status_history_delivery_time
    ON delivery_status_history (delivery_id, created_at, id);

CREATE TABLE delivery_proofs (
    id BIGSERIAL PRIMARY KEY,
    delivery_id INTEGER NOT NULL UNIQUE REFERENCES deliveries(id) ON DELETE CASCADE,
    driver_id INTEGER NOT NULL REFERENCES users(user_id),
    recipient_name VARCHAR(120) NOT NULL CHECK (length(trim(recipient_name)) BETWEEN 2 AND 120),
    confirmation_details VARCHAR(1000) NOT NULL CHECK (length(trim(confirmation_details)) BETWEEN 3 AND 1000),
    delivered_quantity_kg NUMERIC(10,2) NOT NULL CHECK (delivered_quantity_kg > 0),
    notes VARCHAR(500),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT delivery_proofs_notes_length CHECK (notes IS NULL OR length(notes) <= 500)
);

CREATE INDEX idx_delivery_proofs_driver_time
    ON delivery_proofs (driver_id, submitted_at DESC);

CREATE TABLE payouts (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    farmer_id INTEGER NOT NULL REFERENCES users(user_id),
    amount_inr NUMERIC(12,2) NOT NULL,
    platform_fee_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
    net_payout_inr NUMERIC(12,2) NOT NULL,
    upi_id VARCHAR(120) NOT NULL,
    upi_ref VARCHAR(60),
    status VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Processing', 'Settled')),
    settled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (order_id, farmer_id)
);

CREATE TABLE daily_metrics_history (
    id SERIAL PRIMARY KEY,
    metric_date DATE UNIQUE NOT NULL,
    volume_kg NUMERIC(10,2) NOT NULL,
    gmv_inr NUMERIC(12,2) NOT NULL,
    zero_waste_pct NUMERIC(5,2) NOT NULL,
    active_routes INTEGER NOT NULL
);

CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_produce_category_status ON produce_listings(category, status);
CREATE INDEX idx_produce_farmer ON produce_listings(farmer_id);
CREATE INDEX idx_orders_kitchen ON orders(kitchen_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_order_items_farmer ON order_items(farmer_id);
CREATE INDEX idx_payouts_farmer_status ON payouts(farmer_id, status);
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

-- Keep the bootstrap schema aligned with migration 054 for existing databases.
ALTER TABLE driver_profiles
    DROP CONSTRAINT IF EXISTS driver_profiles_availability_status_check;
ALTER TABLE driver_profiles
    ADD CONSTRAINT driver_profiles_availability_status_check
    CHECK (availability_status IN ('available', 'unavailable', 'on_delivery'));

-- Case-insensitive email and driver phone uniqueness for driver registration.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_ci
    ON users (LOWER(email))
    WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_driver_users_phone
    ON users (regexp_replace(phone, '[^0-9]', '', 'g'))
    WHERE role = 'driver';

-- Registration uniqueness guarantees used by POST /api/drivers/register.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_ci
    ON users (LOWER(email))
    WHERE email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_driver_users_phone
    ON users (regexp_replace(phone, '[^0-9]', '', 'g'))
    WHERE role = 'driver';

CREATE TABLE cart_items (
    id SERIAL PRIMARY KEY,
    kitchen_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    produce_id INTEGER NOT NULL REFERENCES produce_listings(id) ON DELETE CASCADE,
    quantity_kg NUMERIC(10,2) NOT NULL CHECK (quantity_kg > 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (kitchen_id, produce_id)
);

CREATE TABLE recurring_orders (
    id SERIAL PRIMARY KEY,
    kitchen_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    produce_id INTEGER NOT NULL REFERENCES produce_listings(id) ON DELETE CASCADE,
    quantity_kg NUMERIC(10,2) NOT NULL CHECK (quantity_kg > 0),
    frequency VARCHAR(20) NOT NULL CHECK (frequency IN ('daily', 'weekly', 'biweekly', 'monthly')),
    start_date DATE NOT NULL,
    end_date DATE,
    next_run_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'cancelled')),
    last_run_at TIMESTAMPTZ,
    last_error TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE saved_products (
    id SERIAL PRIMARY KEY,
    kitchen_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    produce_id INTEGER NOT NULL REFERENCES produce_listings(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (kitchen_id, produce_id)
);

CREATE TABLE recently_viewed_products (
    id SERIAL PRIMARY KEY,
    kitchen_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    produce_id INTEGER NOT NULL REFERENCES produce_listings(id) ON DELETE CASCADE,
    viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (kitchen_id, produce_id)
);

CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    kitchen_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    title VARCHAR(160) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE delivery_addresses (
    id SERIAL PRIMARY KEY,
    kitchen_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    label VARCHAR(60) NOT NULL DEFAULT 'Kitchen',
    contact_name VARCHAR(120) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    postal_code VARCHAR(15) NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
