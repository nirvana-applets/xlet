// Lens data in the service's SQLite database: one row per check with the check itself as JSON,
// the reader's Lens settings, and the correction alerts waiting for the notification poll.
import { DatabaseSync } from "node:sqlite";

const ENDED = ["done", "stopped", "timeout", "failed"];

export function openStore(file) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS checks (
    id TEXT PRIMARY KEY, post_id TEXT NOT NULL, depth TEXT NOT NULL, created_at TEXT NOT NULL, data TEXT NOT NULL)`);
  db.exec("CREATE INDEX IF NOT EXISTS checks_by_post ON checks (post_id, depth, created_at)");
  db.exec("CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL)");
  db.exec("CREATE TABLE IF NOT EXISTS notices (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, data TEXT NOT NULL)");
  const insert = db.prepare("INSERT INTO checks (id, post_id, depth, created_at, data) VALUES (?, ?, ?, ?, ?)");
  const update = db.prepare("UPDATE checks SET data = ? WHERE id = ?");
  const one = db.prepare("SELECT data FROM checks WHERE id = ?");
  const recent = db.prepare("SELECT data FROM checks WHERE json_extract(data, '$.recheckOf') IS NULL ORDER BY created_at DESC LIMIT ?");
  const latest = db.prepare("SELECT data FROM checks WHERE post_id = ? AND depth = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1");
  const latestDone = db.prepare(`SELECT data FROM checks WHERE post_id = ? AND json_extract(data, '$.status') = 'done'
    AND json_extract(data, '$.recheckOf') IS NULL ORDER BY created_at DESC LIMIT 1`);
  const followed = db.prepare(`SELECT data FROM checks WHERE created_at > ? AND json_extract(data, '$.recheckOf') IS NULL
    AND (json_extract(data, '$.follow') = 1 OR json_extract(data, '$.verdict') = 'developing') ORDER BY created_at DESC`);
  const readSettings = db.prepare("SELECT data FROM settings WHERE id = 1");
  const writeSettings = db.prepare("INSERT INTO settings (id, data) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data");
  const addNotice = db.prepare("INSERT OR REPLACE INTO notices (id, created_at, data) VALUES (?, ?, ?)");
  const notices = db.prepare("SELECT data FROM notices WHERE created_at > ? ORDER BY created_at LIMIT 5");
  const parse = row => (row ? JSON.parse(row.data) : null);

  // A check still running when the service stopped can never finish.
  for (const row of db.prepare("SELECT data FROM checks ORDER BY created_at DESC LIMIT 1000").all()) {
    const check = parse(row);
    if (!ENDED.includes(check.status)) update.run(JSON.stringify(endedEarly(check)), check.checkId);
  }

  return {
    add: check => insert.run(check.checkId, check.postId ?? "", check.depth, check.createdAt, JSON.stringify(check)),
    save: check => update.run(JSON.stringify(check), check.checkId),
    get: id => parse(one.get(id)),
    /** The reader's checks, newest first, without the rechecks Lens ran on its own. */
    list: limit => recent.all(limit).map(parse),
    /** The newest check of a post at a depth since `since`, finished or not. */
    latest: (postId, depth, since) => parse(latest.get(postId, depth, since)),
    /** The newest finished check of a post at any depth. */
    latestDone: postId => parse(latestDone.get(postId)),
    /** Checks since `since` that the reader follows, or whose story is still developing. */
    followed: since => followed.all(since).map(parse),
    settings: () => parse(readSettings.get()),
    saveSettings: value => writeSettings.run(JSON.stringify(value)),
    addNotice: notice => addNotice.run(notice.id, notice.createdAt, JSON.stringify(notice)),
    /** Up to 5 alerts newer than `since`, oldest first. */
    notices: since => notices.all(since).map(parse),
    remove: id => db.prepare("DELETE FROM checks WHERE id = ?").run(id),
    clear: () => db.exec("DELETE FROM checks; DELETE FROM notices"),
    prune: before => db.prepare("DELETE FROM checks WHERE created_at < ?").run(before),
    close: () => db.close(),
  };
}

function endedEarly(check) {
  return { ...check, status: "failed", error: { code: "INTERRUPTED", message: "Lens restarted before this check finished." } };
}
