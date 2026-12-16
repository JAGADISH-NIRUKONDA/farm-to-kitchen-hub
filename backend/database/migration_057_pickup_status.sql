-- Pickup progress is attached to each existing delivery, with append-only status history.
ALTER TABLE deliveries
    ADD COLUMN IF NOT EXISTS pickup_status VARCHAR(30),
    ADD COLUMN IF NOT EXISTS pickup_status_updated_at TIMESTAMPTZ;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'deliveries_pickup_status_check'
          AND conrelid = 'deliveries'::regclass
    ) THEN
        ALTER TABLE deliveries ADD CONSTRAINT deliveries_pickup_status_check
            CHECK (pickup_status IN ('ASSIGNED', 'ARRIVED_AT_FARM', 'PICKUP_IN_PROGRESS', 'PICKED_UP'));
    END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS delivery_pickup_status_history (
    id BIGSERIAL PRIMARY KEY,
    delivery_id INTEGER NOT NULL REFERENCES deliveries(id) ON DELETE CASCADE,
    driver_id INTEGER NOT NULL REFERENCES users(user_id),
    changed_by INTEGER NOT NULL REFERENCES users(user_id),
    status VARCHAR(30) NOT NULL
        CHECK (status IN ('ASSIGNED', 'ARRIVED_AT_FARM', 'PICKUP_IN_PROGRESS', 'PICKED_UP')),
    notes VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

UPDATE deliveries
SET pickup_status = CASE WHEN pickup_verified THEN 'PICKED_UP' ELSE 'ASSIGNED' END,
    pickup_status_updated_at = COALESCE(pickup_status_updated_at, pickup_verified_at, assigned_at, NOW())
WHERE assignment_status IN ('assigned', 'completed') AND pickup_status IS NULL;

INSERT INTO delivery_pickup_status_history (delivery_id, driver_id, changed_by, status, created_at)
SELECT d.id, d.driver_id, COALESCE(d.assigned_by, d.driver_id), d.pickup_status,
       COALESCE(d.pickup_status_updated_at, NOW())
FROM deliveries d
WHERE d.pickup_status IS NOT NULL
  AND d.driver_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM delivery_pickup_status_history h
      WHERE h.delivery_id = d.id
  );

CREATE INDEX IF NOT EXISTS idx_delivery_pickup_history_delivery_time
    ON delivery_pickup_status_history (delivery_id, created_at, id);
