-- Add auditable assignment state to the existing one-to-one delivery record.
ALTER TABLE deliveries
    ADD COLUMN IF NOT EXISTS assignment_status VARCHAR(20) NOT NULL DEFAULT 'unassigned',
    ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS assigned_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL;

UPDATE deliveries
SET assignment_status = CASE WHEN driver_id IS NULL THEN 'unassigned'
                              WHEN dropoff_verified OR EXISTS (
                                  SELECT 1 FROM orders o WHERE o.id = deliveries.order_id AND o.status = 'Delivered'
                              ) THEN 'completed' ELSE 'assigned' END,
    assigned_at = CASE WHEN driver_id IS NULL THEN NULL ELSE COALESCE(assigned_at, NOW()) END
WHERE assignment_status = 'unassigned' AND driver_id IS NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'deliveries_assignment_status_check'
          AND conrelid = 'deliveries'::regclass
    ) THEN
        ALTER TABLE deliveries ADD CONSTRAINT deliveries_assignment_status_check
            CHECK (assignment_status IN ('unassigned', 'assigned', 'completed'));
    END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_deliveries_assignment_status
    ON deliveries (assignment_status, order_id);
