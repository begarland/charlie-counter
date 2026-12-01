import { Pool } from "pg";

const connectionString =
  process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL_UNPOOLED;

const g = globalThis;
if (!g.__pool && connectionString) {
  const local = /localhost|127\.0\.0\.1/.test(connectionString);
  g.__pool = new Pool({
    connectionString,
    ssl: local ? false : { rejectUnauthorized: false },
    max: 3,
  });
}

let ready;
async function ensureSchema() {
  if (!ready) {
    ready = g.__pool
      .query(`
        CREATE TABLE IF NOT EXISTS events (
          id         BIGSERIAL PRIMARY KEY,
          kind       TEXT NOT NULL,
          logged_by  TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS events_created_at_idx ON events (created_at);
        CREATE TABLE IF NOT EXISTS stickers (
          id         BIGSERIAL PRIMARY KEY,
          emoji      TEXT NOT NULL,
          logged_by  TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        -- each sticker is earned by a potty trip; remember which one so they're removed together
        ALTER TABLE stickers ADD COLUMN IF NOT EXISTS potty_event_id BIGINT;
        CREATE TABLE IF NOT EXISTS prizes (
          n          INT PRIMARY KEY,          -- 1st prize, 2nd prize, ... (every PER_PRIZE worksheets)
          choice     TEXT NOT NULL,
          chosen_by  TEXT NOT NULL,
          chosen_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
          given_at   TIMESTAMPTZ
        );
        ALTER TABLE events DROP CONSTRAINT IF EXISTS events_kind_check;
        ALTER TABLE events ADD CONSTRAINT events_kind_check CHECK (kind IN ('nose','mouth','potty','teeth_am','teeth_pm','worksheet'));
      `)
      .catch((e) => {
        ready = undefined;
        throw e;
      });
  }
  return ready;
}

export async function query(text, params) {
  if (!g.__pool) throw new Error("DATABASE_URL is not set. Add a Neon Postgres database in Vercel → Storage.");
  await ensureSchema();
  return g.__pool.query(text, params);
}

export function safeTz(tz) {
  // Only allow IANA-style zone names, e.g. America/Chicago
  return typeof tz === "string" && /^[A-Za-z_]+(\/[A-Za-z0-9_+\-]+){0,2}$/.test(tz) ? tz : "UTC";
}
