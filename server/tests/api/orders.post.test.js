const request = require("supertest");
const { setupTestApp } = require("../helpers/testApp");

describe("POST /api/orders", () => {
  const ctx = setupTestApp();

  const validOrder = {
    productName: "Motor Housing M3",
    quantity: 300,
    dueDate: "2026-12-15",
  };

  describe("with valid input", () => {
    test("returns 201 with the new order, defaulting status to Pending", async () => {
      const res = await request(ctx.app).post("/api/orders").send(validOrder);

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        id: expect.any(Number),
        productName: "Motor Housing M3",
        quantity: 300,
        status: "Pending",
        dueDate: "2026-12-15",
        // 300 units = 12 points; due in 5 days = 50 points
        priorityScore: 62,
        createdAt: expect.any(String),
      });
      expect(res.headers.location).toBe(`/api/orders/${res.body.id}`);
    });

    test("saves the order so GET returns it", async () => {
      const created = await request(ctx.app)
        .post("/api/orders")
        .send(validOrder);

      const list = await request(ctx.app).get("/api/orders");

      expect(list.body).toEqual([created.body]);
    });

    test("trims productName and stores the status in its standard spelling", async () => {
      const res = await request(ctx.app)
        .post("/api/orders")
        .send({
          ...validOrder,
          productName: "  Motor Housing M3  ",
          status: "in progress",
        });

      expect(res.status).toBe(201);
      expect(res.body.productName).toBe("Motor Housing M3");
      expect(res.body.status).toBe("In Progress");
    });
  });

  describe("with invalid input", () => {
    test.each([
      [
        "missing productName",
        { ...validOrder, productName: undefined },
        "productName",
      ],
      [
        "blank productName",
        { ...validOrder, productName: "   " },
        "productName",
      ],
      ["quantity of 0", { ...validOrder, quantity: 0 }, "quantity"],
      ["negative quantity", { ...validOrder, quantity: -5 }, "quantity"],
      ["decimal quantity", { ...validOrder, quantity: 2.5 }, "quantity"],
      ["quantity sent as text", { ...validOrder, quantity: "10" }, "quantity"],
      [
        "dueDate in the wrong format",
        { ...validOrder, dueDate: "15/12/2026" },
        "dueDate",
      ],
      [
        "dueDate that does not exist",
        { ...validOrder, dueDate: "2026-02-30" },
        "dueDate",
      ],
      ["unknown status", { ...validOrder, status: "Done" }, "status"],
    ])("returns 400 for %s", async (_description, body, field) => {
      const res = await request(ctx.app).post("/api/orders").send(body);

      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe("Validation failed");
      expect(res.body.error.details).toHaveProperty(field);
    });

    test("lists every problem at once", async () => {
      const res = await request(ctx.app)
        .post("/api/orders")
        .send({ productName: "", quantity: -1, dueDate: "tomorrow" });

      expect(res.status).toBe(400);
      expect(Object.keys(res.body.error.details).sort()).toEqual([
        "dueDate",
        "productName",
        "quantity",
      ]);
    });

    test("does not save anything when validation fails", async () => {
      await request(ctx.app)
        .post("/api/orders")
        .send({ ...validOrder, quantity: 0 });

      const list = await request(ctx.app).get("/api/orders");

      expect(list.body).toEqual([]);
    });
  });
});
