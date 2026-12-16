-- Persist one immutable, text-based proof record for each completed delivery.
-- No photo/signature column is included because the project has no evidence storage service.
CREATE TABLE IF NOT EXISTS delivery_proofs (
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

CREATE INDEX IF NOT EXISTS idx_delivery_proofs_driver_time
    ON delivery_proofs (driver_id, submitted_at DESC);
