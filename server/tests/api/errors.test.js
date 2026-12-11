// Requests that are malformed or go to the wrong place should get a
// JSON error with the right status code, never an HTML error page.

const request = require("supertest");
const { setupTestApp } = require("../helpers/testApp");

describe("Error handling", () => {
  const ctx = setupTestApp();

  describe("non-numeric or invalid order id", () => {
    test.each(["abc", "0", "-1", "1.5"])(
      "PATCH /api/orders/%s returns 400",
      async (id) => {
        const res = await request(ctx.app)
          .patch(`/api/orders/${id}`)
          .send({ status: "Completed" });

        expect(res.status).toBe(400);
        expect(res.body.error.details).toHaveProperty("id");
      },
    );

    test("DELETE /api/orders/abc returns 400", async () => {
      const res = await request(ctx.app).delete("/api/orders/abc");

      expect(res.status).toBe(400);
      expect(res.body.error.details).toHaveProperty("id");
    });
  });

  test("broken JSON returns 400 with a JSON error message", async () => {
    const res = await request(ctx.app)
      .post("/api/orders")
      .set("Content-Type", "application/json")
      .send('{"productName": "Missing closing brace"'); // a string is sent as-is

    expect(res.status).toBe(400);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual({
      error: { message: "Request body is not valid JSON" },
    });
  });

  test("a body over the 100kb limit returns 413", async () => {
    const res = await request(ctx.app)
      .post("/api/orders")
      .send({
        productName: "x".repeat(200 * 1024),
        quantity: 1,
        dueDate: "2026-12-20",
      });

    expect(res.status).toBe(413);
    expect(res.body.error.message).toBe("Request body is too large");
  });

  test("an unknown route returns 404 as JSON", async () => {
    const res = await request(ctx.app).get("/api/does-not-exist");

    expect(res.status).toBe(404);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual({
      error: { message: "Route not found: GET /api/does-not-exist" },
    });
  });

  test("an unsupported method on a real path returns 404 as JSON", async () => {
    const res = await request(ctx.app)
      .put("/api/orders/1")
      .send({ status: "Completed" });

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe("Route not found: PUT /api/orders/1");
  });
});
