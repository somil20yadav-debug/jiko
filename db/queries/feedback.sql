-- name: CreateFeedback :one
INSERT INTO feedback (user_id, message_id, rating, comment)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: FeedbackSummaryForUser :one
SELECT
    count(*) FILTER (WHERE rating = 1)  AS thumbs_up,
    count(*) FILTER (WHERE rating = -1) AS thumbs_down
FROM feedback
WHERE user_id = $1;
