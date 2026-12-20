-- name: CreateMemory :one
INSERT INTO memories (user_id, persona_id, content, source, embedding, importance, occurred_at)
VALUES ($1, $2, $3, $4, $5::vector(384), $6, $7)
RETURNING *;

-- Cosine nearest-neighbour search over one user's memories.
-- <=> is pgvector cosine distance; similarity = 1 - distance.
-- Backed by the HNSW index memories_embedding_hnsw_idx.
-- name: SearchMemoriesByEmbedding :many
SELECT
    id,
    user_id,
    persona_id,
    content,
    source,
    importance,
    occurred_at,
    created_at,
    (1 - (embedding <=> $2::vector(384)))::double precision AS similarity
FROM memories
WHERE user_id = $1
  AND embedding IS NOT NULL
ORDER BY embedding <=> $2::vector(384)
LIMIT $3;

-- name: ListRecentMemories :many
SELECT * FROM memories
WHERE user_id = $1
ORDER BY created_at DESC
LIMIT $2;

-- name: DeleteMemory :exec
DELETE FROM memories WHERE id = $1 AND user_id = $2;
