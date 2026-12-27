// Only pass internal SELECT q.* statements. Filter access and scope first;
// choose one random eligible variant per stem before limiting the draw.
// Rejoin by ID so the ranking column cannot reach the student response.
export function practiceDraw(filtered: string): string {
  return `WITH eligible AS (${filtered}),
    ranked AS (
      SELECT id, row_number() OVER (
        PARTITION BY subject_id, lower(trim(question_text)) ORDER BY random()
      ) AS position FROM eligible
    )
    SELECT chosen.* FROM ranked
    JOIN questions chosen ON chosen.id = ranked.id
    WHERE ranked.position = 1 ORDER BY RANDOM() LIMIT ?`;
}
