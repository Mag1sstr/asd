ALTER TABLE products ADD COLUMN IF NOT EXISTS oem_number TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS condition TEXT NOT NULL DEFAULT 'new';
ALTER TABLE products ADD COLUMN IF NOT EXISTS position TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS warranty_months INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS weight_kg NUMERIC(8,3);
ALTER TABLE products ADD COLUMN IF NOT EXISTS specifications JSONB NOT NULL DEFAULT '{}'::jsonb;
CREATE TABLE IF NOT EXISTS product_vehicle_compatibility (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  make TEXT NOT NULL, model TEXT NOT NULL, generation TEXT NOT NULL DEFAULT '',
  year_from SMALLINT, year_to SMALLINT, engine TEXT NOT NULL DEFAULT '',
  UNIQUE(product_id, make, model, generation, year_from, year_to, engine)
);
CREATE INDEX IF NOT EXISTS products_category_idx ON products(category_id);
CREATE INDEX IF NOT EXISTS products_price_idx ON products(price);
CREATE INDEX IF NOT EXISTS product_vehicle_lookup_idx ON product_vehicle_compatibility(make, model, generation);
