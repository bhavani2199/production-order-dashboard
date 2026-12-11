const request = require("supertest");
const { setupTestApp, insertOrders } = require("../helpers/testApp");

describe("PATCH /api/orders/:id", () => {
  const ctx = setupTestApp();

  let order;
  beforeEach(async () => {
    // 1000 units, overdue -> score 100 while it's still open.
    [order] = await insertOrders(ctx.db, [
      { productName: "Bracket A", quantity: 1000, dueDate: "2026-12-01" },
    ]);
  });

  test("returns 200 with the updated status", async () => {
    const res = await request(ctx.app)
      .patch(`/api/orders/${order.id}`)
      .send({ status: "In Progress" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: order.id,
      status: "In Progress",
      priorityScore: 100,
    });
  });

  test("marking an order Completed drops its priorityScore to 0", async () => {
    const res = await request(ctx.app)
      .patch(`/api/orders/${order.id}`)
      .send({ status: "Completed" });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "Completed", priorityScore: 0 });

    // The change is saved, not just in this one response.
    const list = await request(ctx.app).get("/api/orders");
    expect(list.body[0]).toMatchObject({
      status: "Completed",
      priorityScore: 0,
    });
  });

  test("reopening a Completed order restores its priorityScore", async () => {
    await request(ctx.app)
      .patch(`/api/orders/${order.id}`)
      .send({ status: "Completed" });

    const res = await request(ctx.app)
      .patch(`/api/orders/${order.id}`)
      .send({ status: "Pending" });

    expect(res.body).toMatchObject({ status: "Pending", priorityScore: 100 });
  });

  test("only changes the status, leaving other fields as they were", async () => {
    const res = await request(ctx.app)
      .patch(`/api/orders/${order.id}`)
      .send({ status: "Completed", quantity: 5, productName: "Changed" });

    expect(res.body).toMatchObject({
      productName: "Bracket A",
      quantity: 1000,
    });
  });

  test("returns 404 when the order does not exist", async () => {
    const res = await request(ctx.app)
      .patch("/api/orders/999")
      .send({ status: "Completed" });

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe("Order 999 not found");
  });

  test("returns 400 for an unknown status", async () => {
    const res = await request(ctx.app)
      .patch(`/api/orders/${order.id}`)
      .send({ status: "Done" });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toHaveProperty("status");
  });

  test("returns 400 when no body is sent", async () => {
    const res = await request(ctx.app).patch(`/api/orders/${order.id}`);

    expect(res.status).toBe(400);
  });
});
