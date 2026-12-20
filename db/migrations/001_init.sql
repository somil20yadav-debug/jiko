-- JIKO 自己 — initial schema (migration 001)
-- Postgres 15+ with pgvector. Idempotent-ish: safe to re-run; every object
-- uses IF NOT EXISTS / CREATE OR REPLACE, so a second run is a no-op.
-- It is NOT a down-migration and does not alter existing columns — future
-- schema changes go in new numbered files (002_..., 003_...).
--
-- pgvector notes:
--   * Extension name is "vector". On Supabase: Dashboard -> Database ->
--     Extensions -> enable "vector", or just run this file (CREATE EXTENSION
--     below works there too). Locally use the pgvector/pgvector Docker image
--     or install the extension package; plain postgres images do NOT have it.
--   * vector(384) matches sentence-transformers all-MiniLM-L6-v2 output
--     (384 dimensions) used by the Python brain. Changing the embedding
--     model means a new migration + re-embedding every row.
--   * <=> is cosine distance (0 = identical). Similarity = 1 - distance.
--   * HNSW indexes need pgvector >= 0.5.0. They are approximate but fast;
--     exact search still works for small tables without the index.

BEGIN;

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------- users
-- One row per signed-up human. Anonymous demo visitors live only as a
-- gateway session cookie until they sign up; then auth_subject links the
-- Supabase Auth user (or any provider) to this row.
CREATE TABLE IF NOT EXISTS users (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email         text,
    display_name  text,
    auth_provider text,            -- e.g. 'supabase', 'google'
    auth_subject  text,            -- provider-side user id
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key
    ON users (lower(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_auth_identity_key
    ON users (auth_provider, auth_subject)
    WHERE auth_provider IS NOT NULL AND auth_subject IS NOT NULL;

-- ------------------------------------------------------------- personas
-- A persona is one person's "second self": the style profile extracted from
-- their writing plus a centroid embedding of their samples.
CREATE TABLE IF NOT EXISTS personas (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name                text NOT NULL DEFAULT 'JIKO',
    -- Stylometry output: avg sentence length, vocabulary, punctuation habits,
    -- Hinglish ratio, favourite phrases, values... shape owned by the brain.
    style_profile       jsonb NOT NULL DEFAULT '{}'::jsonb,
    -- Centroid of the user's writing-sample embeddings (all-MiniLM-L6-v2).
    embedding           vector(384),
    source_sample_count integer NOT NULL DEFAULT 0 CHECK (source_sample_count >= 0),
    is_active           boolean NOT NULL DEFAULT true,
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS personas_user_id_idx ON personas (user_id);
-- At most one active persona per user.
CREATE UNIQUE INDEX IF NOT EXISTS personas_one_active_per_user
    ON personas (user_id) WHERE is_active;

-- ------------------------------------------------------------- memories
-- Long-term memory chunks (journal entries, imported notes, distilled chat
-- facts). The brain embeds each chunk; retrieval is cosine over HNSW.
CREATE TABLE IF NOT EXISTS memories (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    persona_id  uuid REFERENCES personas (id) ON DELETE SET NULL,
    content     text NOT NULL CHECK (length(btrim(content)) > 0),
    source      text NOT NULL DEFAULT 'journal'
                CHECK (source IN ('journal', 'chat', 'import', 'note', 'system')),
    embedding   vector(384),       -- NULL until the brain embeds it
    importance  real NOT NULL DEFAULT 0.5 CHECK (importance >= 0 AND importance <= 1),
    occurred_at timestamptz,       -- when the remembered thing happened
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS memories_user_created_idx
    ON memories (user_id, created_at DESC);
-- Approximate nearest-neighbour search, cosine distance.
CREATE INDEX IF NOT EXISTS memories_embedding_hnsw_idx
    ON memories USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- ---------------------------------------------------------------- chats
CREATE TABLE IF NOT EXISTS chats (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    persona_id      uuid REFERENCES personas (id) ON DELETE SET NULL,
    title           text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    last_message_at timestamptz
);

CREATE INDEX IF NOT EXISTS chats_user_recent_idx
    ON chats (user_id, last_message_at DESC NULLS LAST);

-- ------------------------------------------------------------- messages
CREATE TABLE IF NOT EXISTS messages (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    chat_id     uuid NOT NULL REFERENCES chats (id) ON DELETE CASCADE,
    role        text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content     text NOT NULL,
    token_count integer CHECK (token_count IS NULL OR token_count >= 0),
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS messages_chat_created_idx
    ON messages (chat_id, created_at);

-- ------------------------------------------------------------- feedback
-- Thumbs up/down on a persona reply; feeds style-profile corrections.
CREATE TABLE IF NOT EXISTS feedback (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    message_id uuid REFERENCES messages (id) ON DELETE SET NULL,
    rating     smallint NOT NULL CHECK (rating IN (-1, 1)),
    comment    text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS feedback_user_created_idx
    ON feedback (user_id, created_at DESC);

-- ---------------------------------------------------------- usage_events
-- Append-only product/usage log (chat turns, persona builds, token spend).
-- user_id is nullable so anonymous demo usage can be counted too.
CREATE TABLE IF NOT EXISTS usage_events (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id           uuid REFERENCES users (id) ON DELETE SET NULL,
    event_type        text NOT NULL,   -- 'chat', 'chat_stream', 'persona_build', ...
    model             text,
    prompt_tokens     integer CHECK (prompt_tokens IS NULL OR prompt_tokens >= 0),
    completion_tokens integer CHECK (completion_tokens IS NULL OR completion_tokens >= 0),
    metadata          jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS usage_events_type_created_idx
    ON usage_events (event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS usage_events_user_created_idx
    ON usage_events (user_id, created_at DESC) WHERE user_id IS NOT NULL;

-- ------------------------------------------------------------ updated_at
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS users_set_updated_at ON users;
CREATE TRIGGER users_set_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS personas_set_updated_at ON personas;
CREATE TRIGGER personas_set_updated_at
    BEFORE UPDATE ON personas
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS chats_set_updated_at ON chats;
CREATE TRIGGER chats_set_updated_at
    BEFORE UPDATE ON chats
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;

-- Supabase Row Level Security (optional, deliberately NOT enabled here):
-- the gateway/brain connect with a server-side role that bypasses RLS.
-- If the website ever talks to PostgREST directly with the anon key,
-- enable RLS on every table first and add per-user policies, e.g.:
--   ALTER TABLE memories ENABLE ROW LEVEL SECURITY;
--   CREATE POLICY memories_owner ON memories
--     USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
