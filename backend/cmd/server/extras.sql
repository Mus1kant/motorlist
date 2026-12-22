ALTER TABLE registry.users ADD COLUMN IF NOT EXISTS display_name text NOT NULL DEFAULT '';
ALTER TABLE registry.users ADD COLUMN IF NOT EXISTS dark boolean NOT NULL DEFAULT false;
ALTER TABLE registry.users ADD COLUMN IF NOT EXISTS avatar bytea;
CREATE TABLE IF NOT EXISTS registry.documents(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 owner bigint NOT NULL REFERENCES registry.users(id),
 vehicle_id bigint REFERENCES registry.vehicles(id),
 kind text NOT NULL,
 number text NOT NULL,
 expires date NOT NULL,
 version bigint NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS documents_owner ON registry.documents(owner,expires);
CREATE TABLE IF NOT EXISTS registry.gallery(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 vehicle_id bigint NOT NULL REFERENCES registry.vehicles(id),
 photo bytea NOT NULL
);
CREATE INDEX IF NOT EXISTS gallery_car ON registry.gallery(vehicle_id);
