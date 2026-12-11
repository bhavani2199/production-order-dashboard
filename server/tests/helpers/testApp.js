// Shared setup for API tests:
// - Uses an in-memory SQLite DB (:memory:) so tests stay fast and never touch orders.db.
// - Creates a fresh DB and Express app before each test, then closes the DB after.
// - Fixes "today" to 10 Dec 2026 so priority scores stay consistent over time.

const { createDatabase } = require("../../src/db");
const { createApp } = require("../../src/app");
const {
  createOrdersRepository,
} = require("../../src/orders/orders.repository");

const TODAY = new Date(2026, 11, 10); // 10 December 2026 (months are 0-indexed)

function setupTestApp() {
  const ctx = { app: null, db: null };

  beforeEach(() => {
    ctx.db = createDatabase({ filename: ":memory:", seed: false });
    ctx.app = createApp({ db: ctx.db, now: () => TODAY });
  });

  afterEach(() => {
    ctx.db.close();
  });

  return ctx;
}

// Seeds test orders directly into the DB so tests start with known data.
async function insertOrders(db, orders) {
  const repository = createOrdersRepository(db);
  const saved = [];
  for (const order of orders) {
    saved.push(
      await repository.createOrder({
        status: "Pending",
        priorityScore: 0,
        ...order,
      }),
    );
  }
  return saved;
}

module.exports = { setupTestApp, insertOrders, TODAY };
