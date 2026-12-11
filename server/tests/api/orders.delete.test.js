const request = require("supertest");
const { setupTestApp, insertOrders } = require("../helpers/testApp");

describe("DELETE /api/orders/:id", () => {
  const ctx = setupTestApp();

  let keep;
  let remove;
  beforeEach(async () => {
    [keep, remove] = await insertOrders(ctx.db, [
      { productName: "Keep me", quantity: 10, dueDate: "2026-12-20" },
      { productName: "Delete me", quantity: 10, dueDate: "2026-12-20" },
    ]);
  });

  test("returns 204 with an empty body", async () => {
    const res = await request(ctx.app).delete(`/api/orders/${remove.id}`);

    expect(res.status).toBe(204);
    expect(res.text).toBe("");
  });

  test("removes only that order", async () => {
    await request(ctx.app).delete(`/api/orders/${remove.id}`);

    const list = await request(ctx.app).get("/api/orders");

    expect(list.body.map((o) => o.id)).toEqual([keep.id]);
  });

  test("returns 404 when deleting the same order again", async () => {
    await request(ctx.app).delete(`/api/orders/${remove.id}`);

    const res = await request(ctx.app).delete(`/api/orders/${remove.id}`);

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe(`Order ${remove.id} not found`);
  });
});
