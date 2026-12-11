// Entry point: opens the SQLite database file and starts the HTTP server.
// Run with: node src/server.js (or npm start / npm run dev)

const { createDatabase } = require("./db");
const { createApp } = require("./app");

// Use hosting platform's PORT if provided, otherwise default to 3000
const PORT = Number(process.env.PORT) || 3000;

// Open/seed the SQLite database and wire it into the Express app
const db = createDatabase(); // Uses server/orders.db (or DB_FILE env var)
const app = createApp({ db });

// Start listening for incoming HTTP requests
const server = app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});

// Graceful shutdown: when Ctrl+C (SIGINT) or a host stop signal (SIGTERM) arrives,
// finish in-flight requests and close SQLite cleanly so WAL data is saved properly.
function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
