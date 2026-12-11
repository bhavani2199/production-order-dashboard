const request = require("supertest");
const { setupTestApp } = require("../helpers/testApp");

describe("GET /api/health", () => {
  const ctx = setupTestApp();

  test("returns 200 and reports the database as ok", async () => {
    const res = await request(ctx.app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toMatchObject({ status: "ok", database: "ok" });
  });
});
