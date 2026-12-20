-- name: InsertUsageEvent :one
INSERT INTO usage_events (user_id, event_type, model, prompt_tokens, completion_tokens, metadata)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;

-- name: UsageByTypeSince :many
SELECT
    event_type,
    count(*)                            AS events,
    coalesce(sum(prompt_tokens), 0)     AS prompt_tokens,
    coalesce(sum(completion_tokens), 0) AS completion_tokens
FROM usage_events
WHERE created_at >= $1
GROUP BY event_type
ORDER BY events DESC;
