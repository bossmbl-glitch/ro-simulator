-- Visit collector for a fresh database. No IP, user agent, query text or stable visitor id is stored.
-- budget: one row per (Taipei day, salted session hash). hr = Taipei hour of the first beacon (-1 unknown),
-- dv = device class m|d, rf = referrer class, en = entry page, f = bitmask of used features (bit i = usage-features.json[i]).
CREATE TABLE IF NOT EXISTS budget (day TEXT NOT NULL, h TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, hr INTEGER NOT NULL DEFAULT -1, dv TEXT NOT NULL DEFAULT '', rf TEXT NOT NULL DEFAULT '', en TEXT NOT NULL DEFAULT '', f INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day,h));
-- daily: one JSON summary per finished day, written once by the stats endpoint.
CREATE TABLE IF NOT EXISTS daily (day TEXT PRIMARY KEY, j TEXT NOT NULL);
-- Legacy per-feature tables (written until 2026-12-02). Read when summarising old days, trimmed by the daily cleanup.
CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, u INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day,k));
CREATE TABLE IF NOT EXISTS seen (day TEXT NOT NULL, k TEXT NOT NULL, h TEXT NOT NULL, PRIMARY KEY (day,k,h));
