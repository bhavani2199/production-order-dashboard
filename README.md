# Production Order Dashboard

A web app for tracking manufacturing orders. You can create new orders, view them sorted by priority, update their status (**Pending → In Progress → Completed**), and delete orders you no longer need.

- **Backend:** Node.js, Express 5, SQLite (`better-sqlite3`), JavaScript, tested with Jest and Supertest
- **Frontend:** Vue 3, TypeScript, Pinia, Vite, tested with Vitest and Vue Test Utils

---

## Overview for Non-Technical Stakeholders

Many small factories track production orders in shared spreadsheets, where someone has to work out by hand which jobs are late and which to start next. This dashboard replaces that spreadsheet with one shared list. Each order gets a priority score from 0 to 100, based on how many units it needs and how soon it is due, and the list is always sorted with the most urgent work at the top. The page shows at a glance how many orders are pending, in progress, completed or overdue. Every change saves to the server straight away, and the list reloads after each change, so planners work from the same up-to-date information instead of passing spreadsheet versions around.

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

During development, Vite forwards `/api` requests to `localhost:3000`, so the frontend code doesn't hardcode the backend URL.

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

Neither test suite needs the dev server running, and neither touches `orders.db`.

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

## Technical Choices & How It Works

### The stack

- **Frontend:** a Vue 3 single-page app written in TypeScript.
  - Components never call `fetch` directly. They call a Pinia store (`orders.store.ts`), which calls one function per endpoint (`orders.api.ts`), which all go through a single fetch wrapper (`http.ts`).
  - I picked Pinia over Vuex because it is the official Vue 3 store, needs far less boilerplate, and infers TypeScript types without manual typing.
- **Backend:** an Express 5 API with a layer for each job: routes, validation, a priority service, and a repository for database queries.
  - SQLite keeps setup to `npm install`: there is no database server to install.
  - WAL mode lets the dashboard keep reading while an order is being saved.

### Practical choices

- **Order queries live in one file.** All the SQL for orders is in `orders.repository.js`, and it sticks to features SQLite and PostgreSQL share, such as `RETURNING *` on inserts and updates. The functions are `async` even though `better-sqlite3` is synchronous, so the routes won't change when an async PostgreSQL driver replaces it. Seeding and the health check run a few small queries of their own.
- **The server calculates priority.** `GET /api/orders` recalculates every score against today's date and sorts by score, then due date, then ID. After any create, status change or delete, the frontend reloads the list rather than editing it in memory. The sorting rule exists in one place, and scores never go stale.
- **Slow, overlapping responses are ignored.**
  - Each `loadOrders()` call gets an increasing request number, and only the latest one may update the list, so an older response that arrives late can't overwrite newer data.
  - `busyId` in the table and `isSubmitting` in the form ignore extra clicks while a save is in progress.
- **Container queries.** The table turns into stacked cards when its own width drops below 720px (`@container`), not when the window does. On desktop the form sits next to the table, so a wider window can leave the table less room. The form uses the same approach for its quantity and due-date row.
- **Calendar dates.** Due dates are plain `YYYY-MM-DD` strings. Days are counted with `Date.UTC(year, month, day)` on both the server and the client, so time zones and daylight saving can't move a date by a day.
- **Keyboard and screen-reader support:**
  - **Busy buttons stay focusable.** While saving, buttons use `aria-disabled="true"` plus a check in code, instead of `disabled`, which would drop keyboard focus. When the save finishes, focus moves somewhere useful: "Product name" after adding an order, the row's next button after a status change, and the list after a delete.
  - **Inline delete confirm.** Delete turns the row red and swaps its buttons for **Yes, delete** and **Cancel**. Focus lands on Cancel, so pressing Enter twice by accident keeps the order. Escape also cancels.
  - **Other basics:** every input has a real label, with errors linked through `aria-describedby`, and filter buttons use `aria-pressed`. A live region announces creates, status changes and deletes, and status and priority are always written out, not shown by colour alone.

---

## Future Scalability & Next Steps

The current version handles a few thousand orders comfortably. If volume grew well beyond that, or several factories used it, this is what I would change, roughly in this order.

**Database**

- Move from the single SQLite file to PostgreSQL, which handles many people saving at the same time.
- Because order queries live in `orders.repository.js`, the switch is mostly confined to that file and `schema.sql`:
  - `?` placeholders become `$1`, `$2`, …
  - `INTEGER PRIMARY KEY` becomes an identity column
  - `due_date` becomes a real `DATE`
- Add a composite index on `(status, due_date)`, matching the most common query: open orders by status, soonest first.

**API and frontend**

- **Paging.** Add `limit` and `offset` to `GET /api/orders` instead of returning every row.
  - Once the frontend no longer holds every order, filtering moves back to the server (`?status=` already exists).
  - The summary counts would need their own small endpoint.
- **Saving.** Re-fetching the whole list after each save would also give way to updating just the changed row.
- **Login.** Add authentication with JWTs, so only authorised planners can create, change or delete orders.

**Separating services**

- If this grows into a wider ERP, Order Management could become its own API service, with its own database.
- When an order is created or completed, it would notify other services through webhooks or a simple job queue: for example, Inventory to reserve materials, or Scheduling to plan machine time.
- I would only split it once there are real separate teams or workloads. Until then, a single well-structured service is simpler to run and debug.

---

## Testing Strategy

The tests focus on behaviour a user or another developer depends on: the API contract, how errors are handled, and the rules that decide priority and status. They don't check layout or framework internals.

**Backend: 41 Jest + Supertest tests**

- **Isolation:** `tests/helpers/testApp.js` gives every test a fresh in-memory SQLite database (`:memory:`) and a fresh app. Tests run in about a second, never affect each other, and never touch `orders.db`.
- **Real requests:** Supertest sends real HTTP requests to the Express app without starting a server, which is why `app.js` is kept separate from `server.js`.
- **Coverage:**
  - valid create, list, update and delete flows, including sorting, filtering, and Completed orders scoring 0
  - validation errors (`400`), missing IDs (`404`), broken JSON and oversized bodies
  - unknown routes, which must all return the JSON error format

**Frontend: 31 Vitest + Vue Test Utils tests**

- **Helper functions:** status flow, the boundaries between priority levels, and due-date maths, all with a fixed "today".
- **The fetch wrapper**, using a fake `fetch`: JSON responses, `204`, `400` messages for each field, the dev proxy's `502` when the backend is offline, and network failures.
- **The Pinia store**, using a faked API module: loading, keeping the old list when a reload fails, ignoring an older response that arrives last, filtering while the counts still cover every order, and save errors.
- **Components**, rendered in jsdom:
  - the order form's validation, focus on the first invalid field, and placing server errors next to the right field
  - the table's Start button, and the inline delete confirm (Cancel keeps the order and returns focus, Yes deletes it)

To check that the frontend tests can actually fail, the code was broken on purpose in five places during development, and a test caught each one.

---

## Assumptions

- **One factory, no login.** This version is for a single site with trusted users, so anyone who can reach the app can create, change or delete orders.
- **Due dates are calendar days.** Orders are due on a `YYYY-MM-DD` date, not at a specific hour or shift.
- **Quantity weight is capped at 1,000 units.** An order of 1,000 units or more gets the full 40 quantity points, so very large orders don't drown out due dates.
- **All active orders fit in one request.** The frontend loads every order at once and filters in the browser. That works for a few thousand orders; beyond that, paging is the next step.

---

## AI Usage Log

I used Claude (Anthropic's AI assistant) throughout this project. The prompts below are shortened from what I actually sent. For each stage I've noted what I kept, what I changed, and what was caught during review.

### 1. Architecture and database schema

**Prompt:** "Before we write any database code, can you compare SQLite (`better-sqlite3` with a separate repository file for SQL) vs PostgreSQL for this project on easy local setup and handling thousands of orders… Just give me a short comparison table first and wait for me to pick one." I followed up with: "Let's go with SQLite… give me `db/schema.sql`, `db/seed.sql`, `db/index.js` and `orders/orders.service.js`."

**AI Output:**

- A comparison table covering setup effort, saving at the same time, query speed, and moving to PostgreSQL later.
- After I chose SQLite: the schema with CHECK rules and indexes, 5 seed orders, `createDatabase()` with WAL mode that seeds only an empty table, and the 0–100 priority score function.

**How I Used & Modified It:**

- I chose SQLite so anyone cloning the repo can run it without a database server.
- I asked for a one-command sanity check using `:memory:`. Running it, I noticed the seeded **Completed** order scored **100**, because it had a large quantity and an old due date. I had `calculatePriorityScore` take the status into account, so Completed orders now always score 0.
- I also had the status standardised as **`In Progress`** with a capital P across the schema, seed data and service code.

### 2. Backend API and priority scoring

**Prompt:** "Briefly explain how Express routes and middleware work… Then please build the REST API in `server/src/`: `orders.repository.js`, `orders.validation.js`, `orders.routes.js`, `app.js` and `server.js`… with JSON error responses, and keeping `app.js` separate from `server.js` so we can write automated API tests later."

**AI Output:**

- A repository using `?` placeholders and `RETURNING *`, validation that returns a message per field, and routes that recalculate the score on every GET.
- A JSON error handler for broken JSON, oversized bodies and unknown routes, plus graceful shutdown and a set of `curl` commands.
- Later, a Jest + Supertest suite with a fresh `:memory:` database per test.

**How I Used & Modified It:**

- Before committing, I reviewed all five files and asked why each unfamiliar part was there: the SIGINT/SIGTERM handler, `RETURNING *` instead of a second SELECT, and which edge cases were missing.
- I ran the `curl` commands myself against every endpoint, including the `400` and `404` cases.
- I had the validation updated to the `In Progress` spelling.
- For the tests, I asked for an in-memory database so they could never change my local data. All 41 pass.

### 3. Frontend data layer: Pinia store and request guards

**Prompt:** "Compare Pinia vs Vuex and plain Vue on scalability and TypeScript support… wait for me to confirm." Then: "Let's go with Pinia… set up the data layer first so fetch calls and state stay separate from the UI: folder structure, a Vite proxy for `/api`, and the TypeScript types, API helper and Pinia store."

**AI Output:**

- A folder layout (`types/`, `api/`, `stores/`), the `/api` proxy, and `http.ts` with an `ApiError` that carries a message for each field.
- A setup store whose actions reload the list after every save, and which uses an increasing request number so a late response can't overwrite newer data.

**How I Used & Modified It:**

- I chose Pinia and ran the type-check.
- I asked why the store reloads after every save instead of updating the list in memory. I decided to keep the reload, so the server stays the single source of truth for sorting.
- While the UI was being built, a problem came up: the summary counts would have shown 0 whenever a filter was on. The store was changed to load all orders and filter in the browser.

### 4. Responsive table and accessibility

**Prompt:** "Build the UI components using `useOrdersStore`… clean, works on desktop and mobile, and follows accessibility basics (proper labels, keyboard navigation, clear focus states, and screen-reader announcements when statuses change)." Later: "Let's go with the inline confirm on the row, defaulting focus to Cancel."

**AI Output:**

- The order form, the responsive table, filter buttons, summary counts, a live region for announcements, `aria-disabled` buttons, a skip link, and loading and error states.
- Browser checks at several screen widths.

**How I Used & Modified It:**

- Claude's browser checks caught three problems before I received the code:
  - `v-model` on a `type="number"` input turned the quantity into a number and broke validation. It became a text input with `inputmode="numeric"`.
  - The table overflowed at 1280px. It was fixed with an `@container` query, and by moving `display: flex` off the `<td>` onto a wrapper.
  - With the backend stopped, Vite's proxy returned a plain-text `502`. The app now shows "Can't reach the order server".
- I asked why `storeToRefs`, `@container` and `aria-disabled` were used before accepting them.
- I replaced the browser's `window.confirm()` with an inline row confirm that focuses Cancel. I tested Cancel, Escape and "Yes, delete" myself at 1280px.

### 5. Frontend test suite (Vitest)

**Prompt:** "Could you go ahead and set up Vitest and write those 25 tests? Add a `"test": "vitest run"` script… Try not to change any of our existing app/component code… Keep the tests straightforward without snapshot tests."

**AI Output:**

- `vitest.config.ts` (reusing the Vite config, running in jsdom) and test files for the helpers, the fetch wrapper, the store, `OrderForm` and `OrdersTable`.
- 31 tests in total, including each priority boundary as its own case.
- To show the tests can fail, Claude broke the code in five places one at a time and confirmed a test failed each time.

**How I Used & Modified It:**

- I set the limits: no changes to app code, no snapshot tests, and the same `npm test` command as the backend.
- I reviewed the tests, ran them locally, and added them to the type-check.
- The test plan, about 25 cases written first for helpers, then the API, the store and components, was agreed before any test code was written.
