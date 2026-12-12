-- Execute once in the intended Supabase project's SQL Editor.
-- Private schema is not exposed through the public Data API.
CREATE SCHEMA IF NOT EXISTS flow_private;
REVOKE ALL ON SCHEMA flow_private FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS flow_private.workspaces (
    user_id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    revision BIGINT NOT NULL DEFAULT 0 CHECK (revision >= 0)
);
ALTER TABLE flow_private.workspaces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON flow_private.workspaces FROM PUBLIC, anon, authenticated;
-- Python connects server-side through DATABASE_URL, never through browser keys.
