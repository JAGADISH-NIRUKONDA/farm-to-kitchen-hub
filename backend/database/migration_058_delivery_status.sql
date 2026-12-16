-- Add the delivery-progress lifecycle separately from aggregate order status.
ALTER TABLE deliveries
    ADD COLUMN IF NOT EXISTS delivery_status VARCHAR(30),
    ADD COLUMN IF NOT EXISTS delivery_status_updated_at TIMESTAMPTZ;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'deliveries_delivery_status_check'
          AND conrelid = 'deliveries'::regclass
    ) THEN
        ALTER TABLE deliveries ADD CONSTRAINT deliveries_delivery_status_check
            CHECK (delivery_status IN ('PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION', 'DELIVERED'));
    END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS delivery_status_history (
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

UPDATE deliveries d
SET delivery_status = CASE
        WHEN d.dropoff_verified OR EXISTS (SELECT 1 FROM orders o WHERE o.id = d.order_id AND o.status = 'Delivered') THEN 'DELIVERED'
        WHEN d.pickup_verified AND EXISTS (SELECT 1 FROM orders o WHERE o.id = d.order_id AND o.status = 'In Transit') THEN 'IN_TRANSIT'
        WHEN d.pickup_verified THEN 'PICKED_UP'
        ELSE NULL
    END,
    delivery_status_updated_at = COALESCE(d.delivery_status_updated_at, d.dropoff_verified_at, d.pickup_verified_at, d.assigned_at, NOW())
WHERE d.delivery_status IS NULL
  AND (d.pickup_verified OR d.dropoff_verified OR EXISTS (
      SELECT 1 FROM orders o WHERE o.id = d.order_id AND o.status IN ('In Transit', 'Delivered')
  ));

INSERT INTO delivery_status_history (delivery_id, previous_status, new_status, updated_by, created_at)
SELECT d.id, NULL, d.delivery_status, d.driver_id,
       COALESCE(d.delivery_status_updated_at, NOW())
FROM deliveries d
WHERE d.delivery_status IS NOT NULL
  AND d.driver_id IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM delivery_status_history h WHERE h.delivery_id = d.id
  );

CREATE INDEX IF NOT EXISTS idx_delivery_status_history_delivery_time
    ON delivery_status_history (delivery_id, created_at, id);
