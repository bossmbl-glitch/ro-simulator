-- Apply ONCE to the existing production database (schema.sql covers fresh databases only):
--   npx wrangler@4 d1 execute hans-wiki-usage --remote --file=migrations/0002_visit_details.sql
-- Additive and metadata-only: ADD COLUMN with a constant default does not rewrite existing rows.
-- The currently deployed Worker keeps working with these columns (it inserts without them, so defaults apply).
ALTER TABLE budget ADD COLUMN hr INTEGER NOT NULL DEFAULT -1;
ALTER TABLE budget ADD COLUMN dv TEXT NOT NULL DEFAULT '';
ALTER TABLE budget ADD COLUMN rf TEXT NOT NULL DEFAULT '';
ALTER TABLE budget ADD COLUMN en TEXT NOT NULL DEFAULT '';
ALTER TABLE budget ADD COLUMN f INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS daily (day TEXT PRIMARY KEY, j TEXT NOT NULL);
