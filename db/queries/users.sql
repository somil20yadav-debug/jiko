-- name: CreateUser :one
INSERT INTO users (email, display_name, auth_provider, auth_subject)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: GetUserByID :one
SELECT * FROM users WHERE id = $1;

-- name: GetUserByAuthIdentity :one
SELECT * FROM users
WHERE auth_provider = $1 AND auth_subject = $2;

-- name: GetUserByEmail :one
SELECT * FROM users WHERE lower(email) = lower($1);
