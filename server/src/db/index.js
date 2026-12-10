const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");
const { calculatePriorityScore } = require("../orders/orders.service");

const SCHEMA_SQL = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
const SEED_SQL = fs.readFileSync(path.join(__dirname, "seed.sql"), "utf8");

// server/orders.db by default; override with DB_FILE if needed.
const DEFAULT_DB_FILE =
  process.env.DB_FILE || path.join(__dirname, "..", "..", "orders.db");

// Opens SQLite (orders.db by default, or ':memory:' for tests), runs schema, and seeds once.
function createDatabase({ filename = DEFAULT_DB_FILE, seed = true } = {}) {
  const db = new Database(filename);

  // WAL lets readers keep reading while a write is in progress.
  // In-memory databases don't support WAL, so only enable it for files.
  if (filename !== ":memory:") {
    db.pragma("journal_mode = WAL");
  }
  db.pragma("foreign_keys = ON"); // enforce foreign keys if you add related tables later
  db.pragma("busy_timeout = 5000"); // wait up to 5s for a lock instead of failing at once

  db.exec(SCHEMA_SQL);

  if (seed) {
    seedIfEmpty(db);
  }

  return db;
}

function seedIfEmpty(db) {
  const { count } = db
    .prepare("SELECT COUNT(*) AS count FROM production_orders")
    .get();
  if (count > 0) return;

  const selectAll = db.prepare(
    "SELECT id, quantity, due_date, status FROM production_orders",
  );
  const updateScore = db.prepare(
    "UPDATE production_orders SET priority_score = ? WHERE id = ?",
  );

  // One transaction: either all sample rows (with scores) are saved, or none.
  const seedAll = db.transaction(() => {
    db.exec(SEED_SQL);
    for (const row of selectAll.all()) {
      const score = calculatePriorityScore({
        quantity: row.quantity,
        dueDate: row.due_date,
        status: row.status,
      });
      updateScore.run(score, row.id);
    }
  });

  seedAll();
}

module.exports = { createDatabase, DEFAULT_DB_FILE };
