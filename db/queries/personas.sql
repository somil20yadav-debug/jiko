-- name: CreatePersona :one
INSERT INTO personas (user_id, name, style_profile, embedding, source_sample_count)
VALUES ($1, $2, $3, $4::vector(384), $5)
RETURNING *;

-- name: GetActivePersona :one
SELECT * FROM personas
WHERE user_id = $1 AND is_active
LIMIT 1;

-- name: UpdatePersonaStyle :one
UPDATE personas
SET style_profile = $2,
    embedding = $3::vector(384),
    source_sample_count = $4
WHERE id = $1
RETURNING *;

-- name: DeactivatePersonasForUser :exec
UPDATE personas SET is_active = false
WHERE user_id = $1 AND is_active;
