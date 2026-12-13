# Production Order Dashboard

A web app for tracking manufacturing orders. You can create new orders, view them sorted by priority, update their status (**Pending → In Progress → Completed**), and delete orders you no longer need.

- **Backend:** Node.js, Express 5, SQLite (`better-sqlite3`), JavaScript, tested with Jest and Supertest
- **Frontend:** Vue 3, TypeScript, Pinia, Vite, tested with Vitest and Vue Test Utils

---

## Project Structure

```text
server/
  src/
    db/
      schema.sql                  production_orders table, CHECK rules, and indexes
      seed.sql                    5 sample orders with dates relative to today
      index.js                    opens orders.db (or :memory: in tests), runs schema, seeds if empty
    orders/
      orders.repository.js        SQL queries and snake_case to camelCase mapping
      orders.validation.js        request body, status, and ID validation
      orders.service.js           priority score calculation
      orders.routes.js            /api/orders routes
    app.js                        Express app setup (CORS, JSON parser, routes, error handler)
    server.js                     starts the HTTP server and handles shutdown
  tests/
    helpers/testApp.js            creates a fresh in-memory DB and app for each test
    api/*.test.js                 endpoint and error-handling tests

client/
  vite.config.ts                  '@' path alias and /api dev proxy
  vitest.config.ts                Vitest config using jsdom
  src/
    types/order.ts                TypeScript types for orders, requests, and errors
    api/http.ts                   fetch wrapper and ApiError class
    api/orders.api.ts             API calls for each endpoint
    stores/orders.store.ts        Pinia store for orders, filters, loading, and errors
    utils/orders.ts               status helpers, priority labels, and date formatting
    composables/useAnnouncer.ts   screen-reader status announcements
    components/                   OrderForm, OrdersTable, SummaryStrip, StatusFilter, StatusBadge, PriorityMeter
    App.vue                       main layout, loading/error views, and live region
  tests/                          unit and component tests
```

---

## Getting Started

Requires **Node.js 22.12 or newer** (`better-sqlite3` and Vitest need Node 22+).

### 1. Backend

```bash
cd server
npm install
npm run dev        # runs on http://localhost:3000
```

On the first run, the server creates `server/orders.db` and adds 5 sample orders. To reset the database, stop the server and delete `orders.db`, `orders.db-wal`, and `orders.db-shm`.

| Variable        | Default                 | Purpose                      |
| :-------------- | :---------------------- | :--------------------------- |
| `PORT`          | `3000`                  | Port the API listens on      |
| `DB_FILE`       | `server/orders.db`      | Path to the SQLite file      |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Frontend URL allowed by CORS |

### 2. Frontend

Open a second terminal:

```bash
cd client
npm install
npm run dev        # runs on http://localhost:5173
```

During development, Vite forwards `/api` requests to `localhost:3000` so the frontend code doesn't hardcode the backend URL.

| Variable                | Default                 | Purpose                             |
| :---------------------- | :---------------------- | :---------------------------------- |
| `VITE_API_PROXY_TARGET` | `http://localhost:3000` | Backend target for `/api` in dev    |
| `VITE_API_BASE_URL`     | `/api`                  | API base path for production builds |

### 3. Running Tests and Checks

| Folder    | Command              | What It Does                                                      |
| :-------- | :------------------- | :---------------------------------------------------------------- |
| `server/` | `npm test`           | Runs 41 Jest + Supertest API tests using an in-memory database    |
| `client/` | `npm test`           | Runs 31 Vitest tests (utils, API client, Pinia store, components) |
| `client/` | `npm run type-check` | Runs TypeScript checks across the app and tests                   |
| `client/` | `npm run build`      | Type-checks and builds the production bundle in `client/dist/`    |

Neither test suite needs the dev server running and neither touches `orders.db`.

---

## API Endpoints

| Method   | Path                  | Success                                        | Errors                             |
| :------- | :-------------------- | :--------------------------------------------- | :--------------------------------- |
| `GET`    | `/api/health`         | `200`                                          | `500` if the database fails        |
| `GET`    | `/api/orders?status=` | `200`, sorted by priority                      | `400` if status is invalid         |
| `POST`   | `/api/orders`         | `201` with created order + `Location` header   | `400` with field validation errors |
| `PATCH`  | `/api/orders/:id`     | `200` with updated order (`{ "status": ... }`) | `400`, `404`                       |
| `DELETE` | `/api/orders/:id`     | `204`                                          | `400`, `404`                       |

All errors return JSON in the format `{ "error": { "message": "...", "details": { "field": "..." } } }`, including bad JSON (`400`), payloads larger than 100 KB (`413`), and unknown routes (`404`). Status values are matched case-insensitively and saved as `Pending`, `In Progress`, or `Completed`.

**Priority score (0–100):** Up to 40 points based on quantity (reaches 40 at 1,000+ units) plus up to 60 points based on how close the due date is (60 when due today or overdue, down to 0 when 30 or more days away). Completed orders always get a score of `0`.

---

## Design & Technical Notes

- **Priority sorting on the backend:** `GET /api/orders` recalculates scores against today's date and sorts by score, due date, and ID. Whenever an order is created, updated, or deleted, the store reloads the list from the server instead of updating it manually in memory so the order is always accurate.
- **Preventing duplicate or stale requests:**
  - Each `loadOrders()` call tracks a request counter so a slow older response cannot overwrite a newer one.
  - `busyId` in the table and `isSubmitting` in the form block double-clicks while a request is running.
  - `PATCH /api/orders/:id` returns `404` if the order was already deleted.
- **Keeping focus on busy buttons:** Instead of setting `disabled` on buttons while saving (which drops keyboard focus), buttons use `aria-disabled="true"` and ignore extra clicks in JS. After an action finishes, focus moves to a helpful spot—back to **Product name** after adding an order, to the row's next button after updating status, and to the list after deleting.
- **Inline delete confirmation:** Clicking **Delete** highlights the row and swaps the buttons to **Yes, delete** and **Cancel**, focusing **Cancel** by default so pressing Enter twice by mistake won't delete the order. Pressing `Escape` also cancels.
- **Container queries for layout:** `OrdersTable` switches to stacked cards based on its own width (`@container (max-width: 720px)`) rather than screen width, since the form sits next to the table on desktop. `OrderForm` uses the same pattern for its quantity and date inputs.
- **Safe date handling:** Due dates are stored as `YYYY-MM-DD` strings and compared using `Date.UTC(year, month, day)` on both sides so time zones and daylight saving don't shift dates by a day.
- **Accessibility:** All inputs have proper labels with errors linked via `aria-describedby` and `aria-invalid`, filter buttons use `aria-pressed`, a live region announces changes to screen readers, and status/priority always include text labels instead of relying only on color.
- **Backend structure:** `app.js` is separated from `server.js` so Supertest can run against the Express app without opening a port. SQLite runs in WAL mode, and all SQL stays inside `orders.repository.js` using `RETURNING *`.

---

## Development Notes & Fixes

During development, I used AI tools to help draft initial code, test cases, and explanations for concepts like SQLite WAL mode, Pinia's `storeToRefs`, CSS container queries, and `aria-disabled` focus handling.

### Verification steps I ran

- Reviewed all backend and frontend files before committing to check how routes, SQL queries, store actions, and components connect.
- Tested all API endpoints manually with `curl` and inspected the SQLite database directly after creating, updating, and deleting orders.
- Tested the UI across mobile and desktop screen sizes in the browser, including keyboard navigation (`Tab`, `Enter`, `Escape`).
- Ran both test suites (41 Jest tests on the backend, 31 Vitest tests on the frontend) and temporarily broke a few features locally to verify the tests caught them.

### Bugs found and fixed along the way

- **Completed orders scoring 100:** Caught this while checking the database records; updated the scoring logic so completed orders always return `0`.
- **Status casing mismatch:** Standardized `In Progress` across the SQL schema, seed file, and validation, while letting the API accept any capitalization.
- **Quantity field validation bug:** Found during browser testing that `v-model` on `type="number"` converted values to numbers early and broke validation; switched to `type="text"` with `inputmode="numeric"`.
- **Table overflow on wide screens:** Fixed row clipping at 1280px by switching to container queries (`@container`) and removing `display: flex` from `<td>`.
- **502 error when backend is offline:** Updated the fetch helper so Vite's `502 Bad Gateway` response shows `"Can't reach the order server"` instead of a raw proxy error.
- **Summary counts dropping to 0 when filtering:** Updated the Pinia store to fetch all orders once and filter on the client so the status counts stay accurate across filter tabs.
