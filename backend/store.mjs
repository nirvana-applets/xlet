// Lens checks in the service's SQLite database: one row per check, the check itself as JSON.
import { DatabaseSync } from "node:sqlite";

export function openStore(file) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS checks (
    id TEXT PRIMARY KEY, post_id TEXT NOT NULL, depth TEXT NOT NULL, created_at TEXT NOT NULL, data TEXT NOT NULL)`);
  db.exec("CREATE INDEX IF NOT EXISTS checks_by_post ON checks (post_id, depth, created_at)");
  const insert = db.prepare("INSERT INTO checks (id, post_id, depth, created_at, data) VALUES (?, ?, ?, ?, ?)");
  const update = db.prepare("UPDATE checks SET data = ? WHERE id = ?");
  const one = db.prepare("SELECT data FROM checks WHERE id = ?");
  const recent = db.prepare("SELECT data FROM checks ORDER BY created_at DESC LIMIT ?");
  const latest = db.prepare("SELECT data FROM checks WHERE post_id = ? AND depth = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1");
  const parse = row => (row ? JSON.parse(row.data) : null);

  // A check still running when the service stopped can never finish.
  for (const check of recent.all(1000).map(parse)) {
    if (!["done", "stopped", "timeout", "failed"].includes(check.status)) {
      update.run(JSON.stringify(endedEarly(check)), check.checkId);
    }
  }

  return {
    add: check => insert.run(check.checkId, check.postId, check.depth, check.createdAt, JSON.stringify(check)),
    save: check => update.run(JSON.stringify(check), check.checkId),
    get: id => parse(one.get(id)),
    list: limit => recent.all(limit).map(parse),
    /** The newest check of a post at a depth since `since`, finished or not. */
    latest: (postId, depth, since) => parse(latest.get(postId, depth, since)),
    close: () => db.close(),
  };
}

function endedEarly(check) {
  return { ...check, status: "failed", error: { code: "INTERRUPTED", message: "Lens restarted before this check finished." } };
}
