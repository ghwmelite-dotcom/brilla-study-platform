import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { sign } from "hono/jwt";
import worker from "../index";

const JWT_SECRET = "test-secret-that-is-long-enough";

interface RunnableStatement {
  run(): D1Result;
}

function sqliteD1(sqlite: Database.Database): D1Database {
  return {
    prepare(sql: string) {
      let params: unknown[] = [];
      const statement = {
        bind(...values: unknown[]) {
          params = values;
          return statement;
        },
        first<T>() {
          return (sqlite.prepare(sql).get(...params) as T | undefined) ?? null;
        },
        all<T>() {
          return { results: sqlite.prepare(sql).all(...params) as T[] };
        },
        run() {
          const prepared = sqlite.prepare(sql);
          if (prepared.reader) {
            return {
              success: true,
              results: prepared.all(...params),
              meta: {
                changes: sqlite.prepare("SELECT changes() AS changes").get()
                  .changes,
              },
            } as D1Result;
          }
          const result = prepared.run(...params);
          return {
            success: true,
            meta: { changes: result.changes },
          } as D1Result;
        },
      };
      return statement;
    },
    batch(statements: RunnableStatement[]) {
      return sqlite.transaction(() =>
        statements.map((statement) => statement.run()),
      )();
    },
  } as unknown as D1Database;
}

function createDb(): Database.Database {
  const sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL,
      status TEXT NOT NULL,
      is_active INTEGER NOT NULL,
      session_version INTEGER NOT NULL DEFAULT 0,
      subscription_tier_id TEXT,
      subscription_expires_at TEXT,
      trial_expires_at TEXT,
      xp_points INTEGER DEFAULT 0, level INTEGER DEFAULT 1,
      streak_days INTEGER DEFAULT 0, longest_streak INTEGER DEFAULT 0,
      streak_last_activity TEXT, streak_freeze_active INTEGER DEFAULT 0, streak_protections INTEGER DEFAULT 0,
      house TEXT, school_id TEXT
    );
    CREATE TABLE houses (id TEXT PRIMARY KEY);
    CREATE TABLE streak_milestones (id TEXT PRIMARY KEY, days INTEGER);
    CREATE TABLE user_streak_milestones (id TEXT PRIMARY KEY, milestone_id TEXT, user_id TEXT);
    CREATE TABLE race_crossings (cycle_id TEXT, user_id TEXT, PRIMARY KEY(cycle_id, user_id));
    CREATE TABLE race_cycles (id TEXT PRIMARY KEY, scope TEXT, status TEXT, school_id TEXT,
      target_points INTEGER, starts_at TEXT, ends_at TEXT, target_hit_at TEXT);
    CREATE TABLE points_ledger (id TEXT PRIMARY KEY, user_id TEXT, points INTEGER,
      source TEXT, source_ref TEXT, cycle_id TEXT, is_demo_data INTEGER, expires_at TEXT,
      created_at TEXT DEFAULT (datetime('now')));
    CREATE TABLE house_points (id TEXT PRIMARY KEY, house_id TEXT, user_id TEXT,
      points INTEGER, source TEXT, source_id TEXT, period TEXT, is_demo_data INTEGER, expires_at TEXT);
    CREATE TABLE exam_types (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE);
    CREATE TABLE subjects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      exam_type_id TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE topics (id TEXT PRIMARY KEY, subject_id TEXT NOT NULL, name TEXT NOT NULL);
    CREATE TABLE paper_types (id TEXT PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE past_papers (
      id TEXT PRIMARY KEY,
      series TEXT,
      exam_type_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      paper_type_id TEXT NOT NULL,
      year INTEGER NOT NULL,
      title TEXT NOT NULL,
      total_marks INTEGER,
      time_allowed INTEGER,
      specification_id TEXT,
      paper_component_id TEXT,
      session TEXT,
      is_premium INTEGER DEFAULT 0
    );
    CREATE TABLE questions (
      id TEXT PRIMARY KEY,
      topic_id TEXT,
      subject_id TEXT NOT NULL,
      exam_type_id TEXT,
      past_paper_id TEXT,
      question_text TEXT NOT NULL,
      question_type TEXT NOT NULL,
      options TEXT,
      correct_answer TEXT NOT NULL,
      explanation TEXT,
      difficulty TEXT DEFAULT 'medium',
      points INTEGER DEFAULT 3,
      marks INTEGER DEFAULT 1,
      time_limit INTEGER DEFAULT 30,
      question_number INTEGER,
      section TEXT
    );
    CREATE TABLE essay_questions (
      question_id TEXT PRIMARY KEY,
      marking_scheme TEXT,
      marking_rubric TEXT,
      model_answer TEXT,
      required_points TEXT,
      optional_points TEXT
    );
    CREATE TABLE daily_usage (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      usage_date TEXT NOT NULL,
      question_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, usage_date)
    );
    CREATE TRIGGER trg_daily_usage_question_limit_insert
    BEFORE INSERT ON daily_usage
    WHEN NEW.question_count < 0 OR NEW.question_count > 10
    BEGIN SELECT RAISE(ABORT, 'DAILY_QUESTION_LIMIT_EXCEEDED'); END;
    CREATE TRIGGER trg_daily_usage_question_limit_update
    BEFORE UPDATE OF question_count ON daily_usage
    WHEN NEW.question_count < 0 OR NEW.question_count > 10
    BEGIN SELECT RAISE(ABORT, 'DAILY_QUESTION_LIMIT_EXCEEDED'); END;
    CREATE TABLE question_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      user_answer TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      time_taken INTEGER NOT NULL,
      points_earned INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      is_demo_data INTEGER DEFAULT 0,
      expires_at TEXT,
      client_request_id TEXT,
      request_fingerprint TEXT
    );
    CREATE UNIQUE INDEX idx_question_attempts_user_client_request
    ON question_attempts(user_id, client_request_id)
    WHERE client_request_id IS NOT NULL;
    CREATE TABLE user_progress (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      exam_type_id TEXT,
      questions_attempted INTEGER DEFAULT 0,
      questions_correct INTEGER DEFAULT 0,
      mastery_level REAL DEFAULT 0,
      last_attempt_at TEXT,
      created_at TEXT,
      updated_at TEXT,
      is_demo_data INTEGER DEFAULT 0,
      expires_at TEXT,
      UNIQUE(user_id, topic_id, exam_type_id)
    );
    CREATE TABLE paper_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      paper_id TEXT NOT NULL,
      status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'graded', 'partially_graded', 'abandoned')),
      started_at TEXT DEFAULT (datetime('now')),
      time_allowed INTEGER,
      time_used INTEGER,
      submitted_at TEXT,
      total_score INTEGER,
      max_score INTEGER,
      percentage REAL,
      grade TEXT,
      is_demo_data INTEGER DEFAULT 0,
      expires_at TEXT
    );
    CREATE TABLE paper_attempt_answers (
      id TEXT PRIMARY KEY,
      paper_attempt_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      user_answer TEXT,
      is_correct INTEGER,
      time_taken INTEGER,
      marks_earned INTEGER DEFAULT 0,
      ai_score REAL,
      ai_feedback TEXT,
      marking_status TEXT,
      answered_at TEXT DEFAULT (datetime('now')),
      is_demo_data INTEGER DEFAULT 0,
      expires_at TEXT,
      UNIQUE(paper_attempt_id, question_id)
    );
    CREATE TABLE topic_mastery (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      exam_type TEXT NOT NULL,
      mastery_level REAL DEFAULT 0,
      practice_questions_attempted INTEGER DEFAULT 0,
      practice_questions_correct INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT,
      UNIQUE(user_id, topic_id, exam_type)
    );
    CREATE TABLE rate_limits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      identifier TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      request_count INTEGER NOT NULL,
      window_start TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(identifier, endpoint, window_start)
    );

    INSERT INTO users (id, role, status, is_active) VALUES ('student_1', 'student', 'approved', 1);
    INSERT INTO exam_types (id, slug) VALUES
      ('exam_wassce', 'wassce'),
      ('exam_igcse', 'igcse'),
      ('exam_unknown', 'unknown-board');
    INSERT INTO subjects (id, name, slug, exam_type_id) VALUES
      ('subject_math', 'Core Mathematics', 'wassce-core-mathematics', 'exam_wassce'),
      ('subject_igcse', 'IGCSE Mathematics', 'igcse-mathematics', 'exam_igcse'),
      ('subject_unknown', 'Unknown Mathematics', 'unknown-mathematics', 'exam_unknown');
    INSERT INTO topics (id, subject_id, name) VALUES
      ('topic_math', 'subject_math', 'Arithmetic'),
      ('topic_igcse', 'subject_igcse', 'International Mathematics');
    INSERT INTO paper_types (id, name) VALUES ('paper_type_1', 'Paper 1');
    INSERT INTO past_papers (id, exam_type_id, subject_id, paper_type_id, year, title, total_marks, time_allowed)
    VALUES
      ('paper_1', 'exam_wassce', 'subject_math', 'paper_type_1', 2025, 'Mathematics Paper 1', 10, 60),
      ('paper_2', 'exam_wassce', 'subject_math', 'paper_type_1', 2024, 'Mathematics Paper 2', 10, 60);
    INSERT INTO questions (
      id, topic_id, subject_id, exam_type_id, past_paper_id, question_text,
      question_type, options, correct_answer, explanation, points, marks, question_number, section
    ) VALUES
      ('q_free', 'topic_math', 'subject_math', 'exam_wassce', 'paper_1', 'What is 2 + 2?', 'multiple_choice', '[{"id":"A","text":"3"},{"id":"B","text":"4"}]', '4', 'Two plus two is four.', 3, 2, 1, 'A'),
      ('q_foreign', 'topic_math', 'subject_math', 'exam_wassce', 'paper_2', 'What is 3 + 3?', 'multiple_choice', '["5","6"]', 'B', 'Three plus three is six.', 3, 2, 1, 'A'),
      ('q_igcse', 'topic_igcse', 'subject_igcse', 'exam_igcse', NULL, 'International question', 'short_answer', NULL, 'answer', 'Explanation', 3, 1, 1, 'A'),
      ('q_unknown', NULL, 'subject_unknown', 'exam_unknown', NULL, 'Unknown board question', 'short_answer', NULL, 'answer', 'Explanation', 3, 1, 1, 'A');
    INSERT INTO paper_attempts (id, user_id, paper_id, status, time_allowed)
    VALUES ('attempt_1', 'student_1', 'paper_1', 'in_progress', 60);
  `);
  sqlite.exec(readFileSync("database/migrations/637_practice_question_versions.sql", "utf8"));
  return sqlite;
}

async function authToken() {
  return sign(
    {
      userId: "student_1",
      role: "student",
      sessionVersion: 0,
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
    },
    JWT_SECRET,
  );
}

async function request(db: D1Database, path: string, init: RequestInit = {}) {
  const token = await authToken();
  return worker.fetch(
    new Request(`http://test${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    }),
    { DB: db, JWT_SECRET },
  );
}

describe("question and paper lifecycle against real SQLite constraints", () => {
  let sqlite: Database.Database;
  let db: D1Database;

  beforeEach(() => {
    sqlite = createDb();
    db = sqliteD1(sqlite);
  });

  afterEach(() => sqlite.close());

  it("expires missed days consistently, caps weighted race points but preserves display XP", async () => {
    sqlite.exec(`
      UPDATE users SET streak_days=4, longest_streak=4, streak_last_activity=date('now','-2 days');
      INSERT INTO points_ledger (id,user_id,points,source) VALUES ('prev','student_1',100,'question_correct');
    `);
    expect(await (await request(db, "/api/progress")).json()).toMatchObject({data:{streak:0,longestStreak:4}});
    expect(await (await request(db, "/api/streak/info")).json()).toMatchObject({data:{currentStreak:0,longestStreak:4}});
    const response = await request(db, "/api/questions/q_free/attempt", {
      method: "POST", body: JSON.stringify({ answer:"B", clientRequestId:"practice_cap_0001" }),
    });
    expect(response.status).toBe(200);
    expect(sqlite.prepare("SELECT points FROM points_ledger").all()).toEqual([{points:100}]);
    expect(sqlite.prepare("SELECT xp_points,streak_days,longest_streak FROM users").get())
      .toEqual({xp_points:3,streak_days:1,longest_streak:4});
  });

  it("credits graded XP once on replay, advances once per UTC day and reconciles progress", async () => {
    sqlite.exec(`
      INSERT INTO houses VALUES ('h');
      INSERT INTO race_cycles VALUES ('c', 'platform', 'active', NULL, 1,
        datetime('now','-1 day'), datetime('now','+1 day'), NULL);
      UPDATE users SET xp_points=998, streak_days=2, longest_streak=2,
        streak_last_activity=date('now','-1 day'), house='h';
    `);
    const submit = (answer: string, key: string) => request(db, "/api/questions/q_free/attempt", {
      method: "POST", body: JSON.stringify({ answer, clientRequestId: key, pointsEarned: 9000 }),
    });
    const key = "practice_credit_once_0001";
    expect((await submit("B", key)).status).toBe(200);
    expect(await (await submit("B", key)).json()).toMatchObject({data:{idempotent:true}});
    expect((await submit("A", key)).status).toBe(409);
    expect((await submit("A", "practice_credit_once_0002")).status).toBe(200);
    expect(sqlite.prepare("SELECT question_count FROM daily_usage").get()).toEqual({question_count:2});
    expect(sqlite.prepare("SELECT points FROM points_ledger").all()).toEqual([{points:1}]);
    expect(sqlite.prepare("SELECT points FROM house_points").all()).toEqual([{points:1}]);
    expect(sqlite.prepare("SELECT * FROM race_crossings").all()).toEqual([{cycle_id:"c",user_id:"student_1"}]);
    sqlite.exec("UPDATE question_attempts SET created_at=datetime('now','-1 day') WHERE is_correct=1");
    expect(await (await request(db, "/api/progress")).json()).toMatchObject({data:{
      xp:1001, level:2, streak:3, longestStreak:3, totalAttempted:2, totalCorrect:1,
      todayAttempted:1, todayCorrect:0, accuracy:50,
      topicProgress:[{questions_attempted:2, questions_correct:1, mastery_level:50}],
    }});
  });

  it("rolls back allowance, progress, points and streak together on a ledger failure", async () => {
    sqlite.exec("CREATE TRIGGER reject_award BEFORE INSERT ON points_ledger BEGIN SELECT RAISE(ABORT,'rejected'); END;");
    const response = await request(db, "/api/questions/q_free/attempt", {
      method: "POST", body: JSON.stringify({ answer:"B", clientRequestId:"practice_credit_failure_0001" }),
    });
    expect(response.status).toBe(500);
    expect(sqlite.prepare("SELECT xp_points,streak_days FROM users").get()).toEqual({xp_points:0,streak_days:0});
    expect(sqlite.prepare("SELECT * FROM question_attempts").all()).toEqual([]);
    expect(sqlite.prepare("SELECT * FROM user_progress").all()).toEqual([]);
    expect(sqlite.prepare("SELECT * FROM daily_usage").all()).toEqual([]);
  });

  it("submits option ID B, records progress, and consumes one allowance atomically", async () => {
    const response = await request(db, "/api/questions/q_free/attempt", {
      method: "POST",
      body: JSON.stringify({
        answer: "B",
        clientRequestId: "lifecycle_answer_success_0001",
      }),
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      data: { isCorrect: boolean; usage: { used: number } };
    };
    expect(body.data.isCorrect).toBe(true);
    expect(body.data.usage.used).toBe(1);
    sqlite.exec("UPDATE questions SET correct_answer='A' WHERE id='q_free'");
    expect(sqlite.prepare("SELECT correct_answer, origin FROM practice_question_versions WHERE question_id='q_free'").get())
      .toEqual({ correct_answer: "4", origin: "at_submission" });
    expect(
      sqlite
        .prepare("SELECT user_answer, is_correct FROM question_attempts")
        .get(),
    ).toEqual({
      user_answer: "B",
      is_correct: 1,
    });
    expect(
      sqlite.prepare("SELECT question_count FROM daily_usage").get(),
    ).toEqual({ question_count: 1 });
  });

  it("rejects malformed answers before quota mutation and rolls quota back when attempt recording fails", async () => {
    const malformed = await request(db, "/api/questions/q_free/attempt", {
      method: "POST",
      body: JSON.stringify({
        answer: { value: "B" },
        clientRequestId: "lifecycle_answer_malformed_001",
      }),
    });
    expect(malformed.status).toBe(400);
    expect(
      sqlite.prepare("SELECT COUNT(*) AS count FROM daily_usage").get(),
    ).toEqual({ count: 0 });

    sqlite.exec(`
      CREATE TRIGGER fail_question_attempt
      BEFORE INSERT ON question_attempts
      BEGIN SELECT RAISE(ABORT, 'ATTEMPT_WRITE_FAILED'); END;
    `);
    const failed = await request(db, "/api/questions/q_free/attempt", {
      method: "POST",
      body: JSON.stringify({
        answer: "B",
        clientRequestId: "lifecycle_answer_failure_0001",
      }),
    });
    expect(failed.status).toBe(500);
    expect(
      sqlite.prepare("SELECT COUNT(*) AS count FROM daily_usage").get(),
    ).toEqual({ count: 0 });
    expect(
      sqlite.prepare("SELECT COUNT(*) AS count FROM question_attempts").get(),
    ).toEqual({ count: 0 });
  });

  it("fails closed at the daily ceiling and excludes unknown exam boards from unfiltered free reads", async () => {
    sqlite
      .prepare(
        `
      INSERT INTO daily_usage (id, user_id, usage_date, question_count)
      VALUES ('usage_1', 'student_1', date('now'), 10)
    `,
      )
      .run();
    const capped = await request(db, "/api/questions/q_free/attempt", {
      method: "POST",
      body: JSON.stringify({
        answer: "B",
        clientRequestId: "lifecycle_answer_capped_00001",
      }),
    });
    expect(capped.status).toBe(403);
    expect(
      sqlite.prepare("SELECT COUNT(*) AS count FROM question_attempts").get(),
    ).toEqual({ count: 0 });

    sqlite.prepare("DELETE FROM daily_usage").run();
    const listing = await request(db, "/api/questions?limit=20");
    expect(listing.status).toBe(200);
    const body = (await listing.json()) as { data: Array<{ id: string }> };
    const ids = body.data.map((question) => question.id);
    expect(ids).toContain("q_free");
    expect(ids).toContain("q_igcse");
    expect(ids).not.toContain("q_unknown");
  });

  const save = (answer: string) => request(db, "/api/papers/attempts/attempt_1/answer", {
    method: "PUT", body: JSON.stringify({ questionId: "q_free", answer, timeTaken: 0 }),
  });
  const submit = (timeUsed = 0) => request(db, "/api/papers/attempts/attempt_1/submit", {
    method: "POST", body: JSON.stringify({ timeUsed }),
  });

  it("freezes answers at the database deadline but accepts delayed submission of the saved snapshot", async () => {
    expect((await save("B")).status).toBe(200);
    sqlite.exec("UPDATE paper_attempts SET started_at = datetime('now', '-60 minutes')");
    const late = await save("A");
    expect(late.status).toBe(409);
    expect(await late.json()).toMatchObject({ code: "time_limit_exceeded" });
    expect((await submit()).status).toBe(200);
    expect(sqlite.prepare("SELECT time_used, total_score FROM paper_attempts").get())
      .toEqual({ time_used: 3600, total_score: 2 });
  });

  it("takes elapsed time from the server and allows only one concurrent submit", async () => {
    sqlite.exec("UPDATE paper_attempts SET started_at = datetime('now', '-2 minutes')");
    expect((await save("B")).status).toBe(200);
    const outcomes = await Promise.all([submit(5000), submit(0)]);
    expect(outcomes.filter(response => response.ok)).toHaveLength(1);
    const row = sqlite.prepare("SELECT time_used FROM paper_attempts").get() as { time_used: number };
    expect(row.time_used).toBeGreaterThanOrEqual(120);
    expect(row.time_used).toBeLessThan(130);
    expect((await submit()).ok).toBe(false);
  });

  it("recovers an interrupted submit without reopening answers or leaking keys", async () => {
    expect((await save("B")).status).toBe(200);
    sqlite.exec("UPDATE paper_attempts SET status='submitted', submitted_at=datetime('now', '-1 hour'), time_used=25");
    expect((await save("A")).ok).toBe(false);
    const results = await request(db, "/api/papers/attempts/attempt_1/results");
    expect(await results.text()).not.toContain("correct_answer");
    expect((await submit()).status).toBe(200);
    expect(sqlite.prepare("SELECT time_used, total_score FROM paper_attempts").get())
      .toEqual({ time_used: 25, total_score: 2 });
  });

  it("retains the paid answer receipt across a failed grade transaction and a stale retry", async () => {
    sqlite.exec(`
      ALTER TABLE users ADD COLUMN ai_grading_credits INTEGER DEFAULT 2;
      CREATE TABLE subscription_tiers (id TEXT PRIMARY KEY, ai_grading_quota INTEGER);
      INSERT INTO subscription_tiers VALUES ('tier_free', 2);
      UPDATE users SET subscription_tier_id = 'tier_free';
      UPDATE questions SET question_type = 'short_answer' WHERE id = 'q_free';
      CREATE TRIGGER fail_finalize BEFORE UPDATE OF total_score ON paper_attempts
        BEGIN SELECT RAISE(ABORT, 'simulate interruption'); END;
    `);
    expect((await save("my answer")).status).toBe(200);
    expect((await submit()).status).toBe(500);
    expect(sqlite.prepare("SELECT marking_status FROM paper_attempt_answers").get())
      .toEqual({ marking_status: "marking_failed" });
    expect((await submit()).status).toBe(409);
    sqlite.exec("DROP TRIGGER fail_finalize; UPDATE paper_attempts SET submitted_at = datetime('now', '-1 hour')");
    expect((await submit()).status).toBe(200);
    expect(sqlite.prepare("SELECT ai_grading_credits FROM users").get()).toEqual({ ai_grading_credits: 1 });
  });

  it("never credits an empty response for a missing objective key", async () => {
    sqlite.exec("UPDATE questions SET correct_answer='' WHERE id='q_free'");
    expect((await save("")).status).toBe(200);
    expect(await (await submit()).json()).toMatchObject({ data: { totalScore: 0 } });
  });

  it("enforces paper membership, redacts in-progress keys, and grades with canonical columns", async () => {
    const saved = await request(db, "/api/papers/attempts/attempt_1/answer", {
      method: "PUT",
      body: JSON.stringify({
        questionId: "q_free",
        answer: "B",
        timeTaken: 12,
      }),
    });
    expect(saved.status).toBe(200);

    const foreign = await request(db, "/api/papers/attempts/attempt_1/answer", {
      method: "PUT",
      body: JSON.stringify({ questionId: "q_foreign", answer: "B" }),
    });
    expect(foreign.status).toBe(404);
    expect(
      sqlite
        .prepare("SELECT COUNT(*) AS count FROM paper_attempt_answers")
        .get(),
    ).toEqual({ count: 1 });

    const inProgress = await request(
      db,
      "/api/papers/attempts/attempt_1/results",
    );
    expect(inProgress.status).toBe(200);
    const inProgressBody = (await inProgress.json()) as {
      data: { answers: Array<Record<string, unknown>> };
    };
    expect(inProgressBody.data.answers[0].answer_text).toBe("B");
    expect(inProgressBody.data.answers[0]).not.toHaveProperty("correct_answer");
    expect(inProgressBody.data.answers[0]).not.toHaveProperty("explanation");

    const submitted = await request(
      db,
      "/api/papers/attempts/attempt_1/submit",
      {
        method: "POST",
        body: JSON.stringify({ timeUsed: 30 }),
      },
    );
    expect(submitted.status).toBe(200);
    const submittedBody = (await submitted.json()) as {
      data: { status: string; totalScore: number };
    };
    expect(submittedBody.data).toMatchObject({
      status: "graded",
      totalScore: 2,
    });
    expect(
      sqlite
        .prepare("SELECT status, total_score, max_score FROM paper_attempts")
        .get(),
    ).toEqual({
      status: "graded",
      total_score: 2,
      max_score: 10,
    });

    const results = await request(db, "/api/papers/attempts/attempt_1/results");
    expect(results.status).toBe(200);
    const resultsBody = (await results.json()) as {
      data: { attempt: { paper_series: string | null }; answers: Array<Record<string, unknown>> };
    };
    expect(resultsBody.data.attempt.paper_series).toBeNull();
    expect(resultsBody.data.answers[0]).toMatchObject({
      paper_attempt_id: "attempt_1",
      user_answer: "B",
      answer_text: "B",
      correct_answer: "4",
      is_correct: 1,
      marks_earned: 2,
    });
  });
});
