-- Optional low-stakes revision. No membership or gradebook privileges.
CREATE TABLE revision_sets (
 code TEXT PRIMARY KEY NOT NULL,
 teacher TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 class_id TEXT REFERENCES classes(id) ON DELETE SET NULL,
 exam TEXT NOT NULL CHECK(exam IN ('BECE','WASSCE')),
 subject TEXT NOT NULL,
 day TEXT NOT NULL,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 expires TEXT NOT NULL DEFAULT (datetime('now','+7 days'))
);
CREATE INDEX revision_owner ON revision_sets(teacher,created);
CREATE TABLE revision_returns (
 code TEXT NOT NULL REFERENCES revision_sets(code) ON DELETE CASCADE,
 student TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 missed TEXT NOT NULL CHECK(json_valid(missed)),
 PRIMARY KEY(code,student)
) WITHOUT ROWID;
