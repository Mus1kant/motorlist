CREATE TABLE IF NOT EXISTS registry.journal (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    vehicle_id bigint NOT NULL REFERENCES registry.vehicles(id),
    kind text NOT NULL CHECK (kind IN ('fuel','service','repair','other','plan')),
    title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    event_date date,
    mileage bigint CHECK (mileage BETWEEN 0 AND 999999999),
    amount bigint NOT NULL CHECK (amount BETWEEN 0 AND 99999999999),
    version bigint NOT NULL DEFAULT 1,
    CHECK (CASE WHEN kind='plan' THEN amount=0 AND (event_date IS NOT NULL OR mileage IS NOT NULL)
                ELSE event_date IS NOT NULL END)
);
CREATE INDEX IF NOT EXISTS journal_vehicle_idx ON registry.journal(vehicle_id, event_date DESC);
ALTER TABLE registry.journal ADD COLUMN IF NOT EXISTS milliliters integer
 CHECK (milliliters IS NULL OR (kind='fuel' AND milliliters BETWEEN 1 AND 9999999));
ALTER TABLE registry.journal ADD COLUMN IF NOT EXISTS full_tank boolean NOT NULL DEFAULT false
 CHECK (NOT full_tank OR (milliliters IS NOT NULL AND mileage IS NOT NULL));

CREATE TABLE IF NOT EXISTS registry.readings (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 vehicle_id bigint NOT NULL REFERENCES registry.vehicles(id) ON DELETE CASCADE,
 recorded_at timestamptz NOT NULL,
 mileage bigint NOT NULL CHECK (mileage >= 0)
);
CREATE INDEX IF NOT EXISTS readings_car_idx ON registry.readings(vehicle_id, recorded_at);
INSERT INTO registry.readings(vehicle_id, recorded_at, mileage)
 SELECT id, updated_at, mileage FROM registry.active_vehicles v
 WHERE NOT EXISTS (SELECT 1 FROM registry.readings r WHERE r.vehicle_id=v.id);
CREATE OR REPLACE FUNCTION registry.log_reading() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' OR OLD.mileage IS DISTINCT FROM NEW.mileage THEN
   INSERT INTO registry.readings(vehicle_id, recorded_at, mileage)
   VALUES (NEW.id, statement_timestamp(), NEW.mileage);
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER log_reading AFTER INSERT OR UPDATE OF mileage ON registry.vehicles
 FOR EACH ROW EXECUTE FUNCTION registry.log_reading();
