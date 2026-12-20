-- name: CreateChat :one
INSERT INTO chats (user_id, persona_id, title)
VALUES ($1, $2, $3)
RETURNING *;

-- name: ListChatsForUser :many
SELECT * FROM chats
WHERE user_id = $1
ORDER BY last_message_at DESC NULLS LAST, created_at DESC
LIMIT $2;

-- name: CreateMessage :one
INSERT INTO messages (chat_id, role, content, token_count)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: ListMessagesForChat :many
SELECT * FROM messages
WHERE chat_id = $1
ORDER BY created_at ASC
LIMIT $2;

-- name: TouchChatLastMessage :exec
UPDATE chats SET last_message_at = now() WHERE id = $1;
