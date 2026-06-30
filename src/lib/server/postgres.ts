import postgres from "postgres";

let _sql: ReturnType<typeof postgres> | null = null;

export function getSql(): ReturnType<typeof postgres> {
  if (!_sql) {
    const connectionString =
      process.env.POSTGRES_URL ||
      process.env.POSTGRES_URL_NON_POOLING ||
      process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error(
        "Postgres connection string is not configured. Set POSTGRES_URL, POSTGRES_URL_NON_POOLING, or DATABASE_URL.",
      );
    }

    _sql = postgres(connectionString, {
      prepare: false,
      max: 1,
      idle_timeout: 20,
      connect_timeout: 15,
    });

    // Fire-and-forget schema init on first connection — queries don't block on it
    // since the schema is stable. The promise is memoized so it only runs once.
    if (!schemaReady) {
      schemaReady = _sql.unsafe(schemaStatements).then(() => undefined);
      schemaReady.catch((err) =>
        console.error("[postgres] Schema init failed:", err),
      );
    }
  }

  return _sql;
}

const schemaStatements = `
CREATE TABLE IF NOT EXISTS user_versions (
  user_id TEXT NOT NULL,
  version_id TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, version_id)
);

CREATE TABLE IF NOT EXISTS user_collections (
  user_id TEXT NOT NULL,
  collection_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, collection_id)
);

CREATE TABLE IF NOT EXISTS user_links (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  branch_url TEXT NOT NULL,
  branch_link_id TEXT,
  fallback_url TEXT NOT NULL,
  campaign TEXT NOT NULL,
  channel TEXT,
  feature TEXT,
  tags JSONB,
  data JSONB,
  source TEXT NOT NULL,
  title TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS user_links_user_id_created_at_idx
  ON user_links (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY,
  locale TEXT NOT NULL,
  captions_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS master_collections (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  discovered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_accessed_at TIMESTAMPTZ
);

ALTER TABLE master_collections ADD COLUMN IF NOT EXISTS last_accessed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS plan_collections (
  plan_id TEXT NOT NULL,
  set_id TEXT NOT NULL,
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (plan_id, set_id)
);

CREATE INDEX IF NOT EXISTS plan_collections_plan_id_idx
  ON plan_collections (plan_id);

CREATE INDEX IF NOT EXISTS plan_collections_set_id_idx
  ON plan_collections (set_id);

CREATE TABLE IF NOT EXISTS teams_webhooks (
  id TEXT PRIMARY KEY,
  webhook_url TEXT NOT NULL,
  channel_name TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS cache_configuration (
  id SMALLINT PRIMARY KEY DEFAULT 1,
  language_tags JSONB NOT NULL,
  cached_at BIGINT NOT NULL,
  CONSTRAINT cache_configuration_singleton CHECK (id = 1)
);

CREATE TABLE IF NOT EXISTS cache_collection_metadata (
  set_id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  collections JSONB NOT NULL,
  cached_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS cache_plans_by_language (
  set_id TEXT NOT NULL,
  language_tag TEXT NOT NULL,
  plans JSONB NOT NULL,
  cached_at BIGINT NOT NULL,
  PRIMARY KEY (set_id, language_tag)
);

CREATE TABLE IF NOT EXISTS cache_plan_details (
  plan_id TEXT PRIMARY KEY,
  publisher TEXT,
  total_days INTEGER,
  cached_at BIGINT NOT NULL
);
`;

let schemaReady: Promise<void> | null = null;

/** Waits for the schema to be ready. Useful in migration scripts. */
export async function ensurePostgresSchema(): Promise<void> {
  // Calling getSql() triggers fire-and-forget schema init if not already started.
  getSql();
  await schemaReady;
}

export async function closePostgres(): Promise<void> {
  if (_sql) {
    await _sql.end({ timeout: 5 });
  }
}
