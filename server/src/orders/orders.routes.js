const express = require("express");
const { calculatePriorityScore } = require("./orders.service");
const {
  parseOrderId,
  validateCreateOrder,
  validateStatusUpdate,
  validateStatusFilter,
} = require("./orders.validation");

// Builds all /api/orders routes.
// `now` defaults to the real clock, but tests can pass a fixed date.
function createOrdersRouter({ repository, now = () => new Date() }) {
  const router = express.Router();

  // Helper: recalculates priorityScore using today's date so urgency never goes stale
  const withLiveScore = (order, today) => ({
    ...order,
    priorityScore: calculatePriorityScore(order, today),
  });

  // GET /api/orders (supports optional ?status=Pending filter)
  // Sorted: highest priorityScore first - earliest dueDate - lowest id
  router.get("/", async (req, res) => {
    const filter = validateStatusFilter(req.query.status);
    if (!filter.ok) return sendValidationError(res, filter.errors);

    const today = now();
    const orders = (await repository.listOrders({ status: filter.value }))
      .map((order) => withLiveScore(order, today))
      .sort(
        (a, b) =>
          b.priorityScore - a.priorityScore ||
          a.dueDate.localeCompare(b.dueDate) ||
          a.id - b.id,
      );

    res.json(orders);
  });

  // POST /api/orders — creates a new production order and returns 201 Created
  router.post("/", async (req, res) => {
    const result = validateCreateOrder(req.body);
    if (!result.ok) return sendValidationError(res, result.errors);

    const priorityScore = calculatePriorityScore(result.value, now());
    const order = await repository.createOrder({
      ...result.value,
      priorityScore,
    });

    // Include standard Location header pointing to the newly created resource
    res.status(201).location(`${req.baseUrl}/${order.id}`).json(order);
  });

  // PATCH /api/orders/:id — updates an order's status (e.g., { "status": "Completed" })
  router.patch("/:id", async (req, res) => {
    const id = parseOrderId(req.params.id);
    if (!id)
      return sendValidationError(res, {
        id: "must be a positive whole number",
      });

    const result = validateStatusUpdate(req.body);
    if (!result.ok) return sendValidationError(res, result.errors);

    const existing = await repository.getOrderById(id);
    if (!existing) return sendNotFound(res, id);

    // Recalculate score with the new status (e.g., 'Completed' immediately becomes 0)
    const priorityScore = calculatePriorityScore(
      { ...existing, status: result.value.status },
      now(),
    );
    const updated = await repository.updateOrderStatus(
      id,
      result.value.status,
      priorityScore,
    );
    if (!updated) return sendNotFound(res, id); // Safety check if deleted mid-request

    res.json(updated);
  });

  // DELETE /api/orders/:id — deletes an order and returns 204 No Content
  router.delete("/:id", async (req, res) => {
    const id = parseOrderId(req.params.id);
    if (!id)
      return sendValidationError(res, {
        id: "must be a positive whole number",
      });

    const deleted = await repository.deleteOrder(id);
    if (!deleted) return sendNotFound(res, id);

    res.status(204).end();
  });

  return router;
}

// Helper for 400 Bad Request responses with field-level error details
function sendValidationError(res, details) {
  return res
    .status(400)
    .json({ error: { message: "Validation failed", details } });
}

// Helper for 404 Not Found responses
function sendNotFound(res, id) {
  return res.status(404).json({ error: { message: `Order ${id} not found` } });
}

module.exports = { createOrdersRouter };
