BEGIN;
CREATE SCHEMA registry;
SET LOCAL search_path = registry, pg_catalog;
CREATE TABLE users (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL UNIQUE,
    password_hash text NOT NULL CHECK (btrim(password_hash) <> ''),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    CHECK (email = lower(btrim(email)) AND email <> '')
);
CREATE TABLE sessions (
    token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
    user_id bigint NOT NULL REFERENCES users(id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    last_seen_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    revoked_at timestamptz,
    CHECK (last_seen_at >= created_at AND
        last_seen_at < created_at + interval '24 hours'),
    CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);
CREATE TABLE vehicles (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES users(id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    brand text NOT NULL CHECK (btrim(brand) <> ''),
    model text NOT NULL CHECK (btrim(model) <> ''),
    year integer NOT NULL CHECK (year >= 1886),
    vin varchar(17) COLLATE "C" NOT NULL
        CHECK (vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),
    plate text NOT NULL CHECK (plate ~ '[^[:space:]-]'),
    mileage bigint NOT NULL CHECK (mileage >= 0),
    color text,
    body_type text,
    fuel text,
    power numeric CHECK (power > 0 AND power < 'Infinity'::numeric),
    version bigint NOT NULL DEFAULT 1 CHECK (version >= 1),
    created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
    deleted_at timestamptz,
    CHECK (updated_at >= created_at),
    CHECK (deleted_at IS NULL OR deleted_at = updated_at)
);
CREATE TABLE vehicle_photos (
    vehicle_id bigint PRIMARY KEY REFERENCES vehicles(id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    storage_key text NOT NULL UNIQUE
        CHECK (storage_key COLLATE "C" ~ '^[0-9a-f]{32}$'),
    mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png')),
    size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
    uploaded_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE INDEX sessions_created_idx ON sessions(created_at);
CREATE INDEX vehicles_user_idx ON vehicles(user_id);
CREATE UNIQUE INDEX vehicles_active_vin_uq ON vehicles(user_id, vin)
    WHERE deleted_at IS NULL;
CREATE INDEX vehicles_active_order_idx
    ON vehicles(user_id, updated_at DESC, id DESC)
    WHERE deleted_at IS NULL;
CREATE FUNCTION validate_vehicle_year() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
    IF NEW.year > EXTRACT(YEAR FROM
        statement_timestamp() AT TIME ZONE 'Europe/Moscow') THEN
        RAISE EXCEPTION 'Год выпуска позже текущего' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER vehicles_validate_year
BEFORE INSERT OR UPDATE OF year ON vehicles
FOR EACH ROW EXECUTE FUNCTION validate_vehicle_year();
CREATE VIEW active_vehicles AS
SELECT * FROM vehicles WHERE deleted_at IS NULL;
CREATE VIEW active_vehicle_summary AS
SELECT v.user_id, count(*) AS vehicle_count,
       count(p.vehicle_id) AS photo_count
FROM active_vehicles AS v
LEFT JOIN vehicle_photos AS p ON p.vehicle_id = v.id
GROUP BY v.user_id;
REVOKE ALL ON SCHEMA registry FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA registry FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION validate_vehicle_year() FROM PUBLIC;
COMMIT;
