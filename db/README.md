# JIKO database (Postgres + pgvector)

Schema and type-safe queries for users, personas, memories, chats,
messages, feedback and usage events. Embeddings are `vector(384)` —
sentence-transformers **all-MiniLM-L6-v2** output from the Python brain —
searched with cosine distance (`<=>`) over an HNSW index.

```
db/
  migrations/001_init.sql   schema (idempotent-ish: safe to re-run)
  queries/*.sql             sqlc queries — the source of truth for data access
  sqlc.yaml                 sqlc config (generates Go into db/gen/)
```

## Run it on Supabase (planned home)

1. Create a Supabase project (Mumbai region, same as Taxync).
2. Dashboard → **SQL Editor** → paste `migrations/001_init.sql` → Run.
   The file creates the `vector` extension itself; no separate step needed.
   (Or enable it first under Database → Extensions → `vector`.)
3. Grab the connection string: Dashboard → **Connect** → URI
   (`postgresql://postgres.[ref]:[password]@...pooler.supabase.com:6543/postgres`).
   Use the **transaction pooler** (port 6543) from serverless/short-lived
   services, direct connection (5432) for migrations.
4. Put it in the service env — never in git:

   ```bash
   DATABASE_URL=postgresql://postgres.[ref]:[password]@aws-0-ap-south-1.pooler.supabase.com:6543/postgres
   ```

Re-running `001_init.sql` is a no-op (`IF NOT EXISTS` everywhere). New
schema changes go in new numbered files (`002_...sql`), applied in order.

## Run it locally (Docker)

Plain `postgres` images don't ship pgvector — use the pgvector image:

```bash
docker run -d --name jiko-db -p 5432:5432 \
  -e POSTGRES_PASSWORD=jiko-local-only \
  pgvector/pgvector:pg16

export DATABASE_URL=postgresql://postgres:jiko-local-only@localhost:5432/postgres
psql "$DATABASE_URL" -f db/migrations/001_init.sql
```

## Tables

| Table | Holds |
| --- | --- |
| `users` | Signed-up humans; `auth_provider` + `auth_subject` link the Supabase Auth user. |
| `personas` | One person's second self: `style_profile` jsonb + centroid `embedding vector(384)`. One active per user (partial unique index). |
| `memories` | Long-term memory chunks with embeddings; HNSW cosine index. |
| `chats` / `messages` | Conversations with the persona. |
| `feedback` | Thumbs up/down (`rating` -1/1) on replies. |
| `usage_events` | Append-only usage/token log; `user_id` nullable for anonymous demo counting. |

Deleting a user cascades to their personas, memories, chats and feedback —
"delete my data" is one `DELETE FROM users WHERE id = $1`.

## Queries (sqlc)

`queries/*.sql` are [sqlc](https://sqlc.dev) queries: write SQL, get
type-safe Go. After editing schema or queries:

```bash
go install github.com/sqlc-dev/sqlc/cmd/sqlc@latest   # once
cd db && sqlc generate                                 # writes db/gen/
```

Vector parameters travel as text (`"[0.1,0.2,...]"`, cast with
`::vector(384)` in the SQL — sqlc names those params `ColumnN`); result
columns scan into pgvector-go's `pgvector.Vector`. Generated code is
committed in `db/gen/` so builds never need sqlc installed.

Memory search example (from `queries/memories.sql`): nearest memories for a
user by cosine similarity, `1 - (embedding <=> $2::vector(384))`, ordered by
distance so the HNSW index does the work.

## Security notes

- `DATABASE_URL` contains a password: env vars / secret manager only,
  never committed, never in the website bundle.
- RLS is **not** enabled by the migration: gateway/brain connect with a
  server-side role. If the browser ever queries Supabase directly with the
  anon key, enable Row Level Security on every table first — the policy
  sketch is at the bottom of `001_init.sql`.
