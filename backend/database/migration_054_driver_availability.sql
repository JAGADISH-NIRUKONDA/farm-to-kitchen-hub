-- Add the workflow-managed ON_DELIVERY state to the existing availability field.
BEGIN;

ALTER TABLE driver_profiles
    DROP CONSTRAINT IF EXISTS driver_profiles_availability_status_check;

ALTER TABLE driver_profiles
    ADD CONSTRAINT driver_profiles_availability_status_check
    CHECK (availability_status IN ('available', 'unavailable', 'on_delivery'));

COMMIT;
