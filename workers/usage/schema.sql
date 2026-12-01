-- Daily visit counter. No IP, user agent, query text or stable visitor id is stored.
-- `budget` is the only table written now: one row per (Taipei day, salted session hash). n is always 1.
CREATE TABLE IF NOT EXISTS budget (day TEXT NOT NULL, h TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day,h));
-- Legacy per-feature tables (written until 2026-12-02, now only trimmed by the daily cleanup). Kept so history and the cleanup job keep working.
CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, u INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day,k));
CREATE TABLE IF NOT EXISTS seen (day TEXT NOT NULL, k TEXT NOT NULL, h TEXT NOT NULL, PRIMARY KEY (day,k,h));
