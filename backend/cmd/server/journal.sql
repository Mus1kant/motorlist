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
