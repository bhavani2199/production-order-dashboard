const request = require("supertest");
const { setupTestApp, insertOrders } = require("../helpers/testApp");

describe("GET /api/orders", () => {
  const ctx = setupTestApp();

  // Scores below are for the fixed test date, 2026-12-10.
  const sampleOrders = [
    // Expected score in comments: quantity part (max 40) + due-date part (max 60)
    { productName: "Gear E", quantity: 1, dueDate: "2027-02-01" }, //  0 (far away, tiny)
    { productName: "Bracket A", quantity: 1000, dueDate: "2026-12-01" }, // 100 (overdue, big)
    {
      productName: "Seal C",
      quantity: 2000,
      dueDate: "2026-11-30",
      status: "Completed",
    }, // 0
    {
      productName: "Valve B",
      quantity: 500,
      dueDate: "2026-12-25",
      status: "In Progress",
    }, // 50
    { productName: "Shaft D", quantity: 1, dueDate: "2027-01-20" }, //  0 (far away, tiny)
  ];

  test("returns an empty list when there are no orders", async () => {
    const res = await request(ctx.app).get("/api/orders");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test("returns orders in camelCase with a live priorityScore", async () => {
    await insertOrders(ctx.db, [sampleOrders[1]]);

    const res = await request(ctx.app).get("/api/orders");

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toEqual({
      id: expect.any(Number),
      productName: "Bracket A",
      quantity: 1000,
      status: "Pending",
      dueDate: "2026-12-01",
      priorityScore: 100,
      createdAt: expect.any(String),
    });
  });

  test("sorts by highest priorityScore first, then earliest dueDate", async () => {
    await insertOrders(ctx.db, sampleOrders);

    const res = await request(ctx.app).get("/api/orders");

    expect(res.status).toBe(200);
    // Seal C, Shaft D and Gear E all score 0, so they're ordered by due date.
    expect(res.body.map((o) => [o.productName, o.priorityScore])).toEqual([
      ["Bracket A", 100],
      ["Valve B", 50],
      ["Seal C", 0],
      ["Shaft D", 0],
      ["Gear E", 0],
    ]);
  });

  test("a Completed order scores 0 even when overdue with a big quantity", async () => {
    await insertOrders(ctx.db, [sampleOrders[2]]);

    const res = await request(ctx.app).get("/api/orders");

    expect(res.body[0]).toMatchObject({
      status: "Completed",
      priorityScore: 0,
    });
  });

  describe("?status= filter", () => {
    test("returns only orders with that status", async () => {
      await insertOrders(ctx.db, sampleOrders);

      const res = await request(ctx.app)
        .get("/api/orders")
        .query({ status: "Pending" });

      expect(res.status).toBe(200);
      expect(res.body.map((o) => o.productName)).toEqual([
        "Bracket A",
        "Shaft D",
        "Gear E",
      ]);
      expect(res.body.every((o) => o.status === "Pending")).toBe(true);
    });

    test("matches the status regardless of capitalisation", async () => {
      await insertOrders(ctx.db, sampleOrders);

      const res = await request(ctx.app)
        .get("/api/orders")
        .query({ status: "in progress" });

      expect(res.status).toBe(200);
      expect(res.body.map((o) => o.productName)).toEqual(["Valve B"]);
      expect(res.body[0].status).toBe("In Progress");
    });

    test("returns 400 for an unknown status", async () => {
      const res = await request(ctx.app)
        .get("/api/orders")
        .query({ status: "Done" });

      expect(res.status).toBe(400);
      expect(res.body.error.details).toHaveProperty("status");
    });
  });
});
