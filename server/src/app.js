// Builds and configures the Express app without starting the network server.
// server.js calls app.listen(), while automated tests can pass this app directly
// to Supertest with an in-memory database: createApp({ db: createDatabase({ filename: ':memory:' }) })

const express = require("express");
const cors = require("cors");
const { createOrdersRepository } = require("./orders/orders.repository");
const { createOrdersRouter } = require("./orders/orders.routes");

function createApp({
  db,
  corsOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173", // Vite dev server port
  now,
} = {}) {
  if (!db) throw new Error("createApp needs a db");

  const app = express();

  // Hide the "X-Powered-By: Express" header for basic security hygiene
  app.disable("x-powered-by");

  // Allow browser requests from the Vue frontend
  app.use(cors({ origin: corsOrigin }));

  // Parse incoming JSON bodies (and reject payloads larger than 100kb)
  app.use(express.json({ limit: "100kb" }));

  // Health check endpoint — verifies both the server and SQLite connection are alive
  app.get("/api/health", (req, res) => {
    db.prepare("SELECT 1").get(); // Throws (-> 500 error handler) if the database fails
    res.json({ status: "ok", database: "ok", time: new Date().toISOString() });
  });

  // Mount all order endpoints under /api/orders
  app.use(
    "/api/orders",
    createOrdersRouter({ repository: createOrdersRepository(db), now }),
  );

  // 404 catch-all: runs if no route above matched the URL
  app.use((req, res) => {
    res
      .status(404)
      .json({
        error: { message: `Route not found: ${req.method} ${req.path}` },
      });
  });

  // Global JSON error handler (Express recognizes it by the 4 parameters: err, req, res, next).
  // Prevents Express from sending back an HTML crash page when something throws.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
      return res
        .status(400)
        .json({ error: { message: "Request body is not valid JSON" } });
    }
    if (err.type === "entity.too.large") {
      return res
        .status(413)
        .json({ error: { message: "Request body is too large" } });
    }
    if (
      typeof err.code === "string" &&
      err.code.startsWith("SQLITE_CONSTRAINT")
    ) {
      return res
        .status(400)
        .json({ error: { message: "Order data breaks a database rule" } });
    }

    console.error(err);
    res
      .status(500)
      .json({ error: { message: "Something went wrong on the server" } });
  });

  return app;
}

module.exports = { createApp };
