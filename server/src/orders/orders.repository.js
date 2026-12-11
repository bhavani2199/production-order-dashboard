// All SQL queries for production orders live in this file.
// Keeping SQL isolated here means if we ever switch from SQLite to PostgreSQL,
// we only need to update this file.

// Converts a database row (snake_case columns) into a JS object (camelCase keys)
function toOrder(row) {
  if (!row) return null; // Return null safely if no matching order was found

  return {
    id: row.id,
    productName: row.product_name,
    quantity: row.quantity,
    status: row.status,
    dueDate: row.due_date,
    priorityScore: row.priority_score,
    createdAt: row.created_at,
  };
}

// Creates all database functions using the database connection passed in
function createOrdersRepository(db) {
  // Prepare SQL statements once up front (faster and prevents SQL injection via ?)
  const statements = {
    listAll: db.prepare(
      "SELECT * FROM production_orders ORDER BY due_date, id",
    ),
    listByStatus: db.prepare(
      "SELECT * FROM production_orders WHERE status = ? ORDER BY due_date, id",
    ),
    getById: db.prepare("SELECT * FROM production_orders WHERE id = ?"),
    insert: db.prepare(
      `INSERT INTO production_orders (product_name, quantity, status, due_date, priority_score)
       VALUES (?, ?, ?, ?, ?)
       RETURNING *`, // Sends back the newly created row immediately
    ),
    updateStatus: db.prepare(
      `UPDATE production_orders SET status = ?, priority_score = ?
       WHERE id = ?
       RETURNING *`, // Sends back the updated row immediately
    ),
    remove: db.prepare("DELETE FROM production_orders WHERE id = ?"),
  };

  return {
    // Get all orders, or filter by status if provided
    // Note: marked async so routes can `await` them (helpful if we switch to PostgreSQL later)
    async listOrders({ status } = {}) {
      const rows = status
        ? statements.listByStatus.all(status)
        : statements.listAll.all();
      return rows.map(toOrder);
    },

    // Find a single order by ID (returns null if not found)
    async getOrderById(id) {
      return toOrder(statements.getById.get(id));
    },

    // Insert a new order and return the created record
    async createOrder({
      productName,
      quantity,
      status,
      dueDate,
      priorityScore,
    }) {
      return toOrder(
        statements.insert.get(
          productName,
          quantity,
          status,
          dueDate,
          priorityScore,
        ),
      );
    },

    // Update an order's status and priority score (returns null if ID doesn't exist)
    async updateOrderStatus(id, status, priorityScore) {
      return toOrder(statements.updateStatus.get(status, priorityScore, id));
    },

    // Delete an order by ID (returns true if deleted, false if ID didn't exist)
    async deleteOrder(id) {
      return statements.remove.run(id).changes > 0;
    },
  };
}

module.exports = { createOrdersRepository, toOrder };
