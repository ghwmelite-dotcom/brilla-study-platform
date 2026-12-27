-- One replaceable snapshot per student. No raw capability, answers or payment details.
CREATE TABLE progress_links (
 student TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 digest TEXT NOT NULL UNIQUE,
 snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
 expires TEXT NOT NULL
);
CREATE INDEX progress_links_expiry ON progress_links(expires);
