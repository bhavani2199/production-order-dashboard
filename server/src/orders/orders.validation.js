// Input checks for the orders API. Each validator returns:
//   { ok: true,  value }   -> cleaned data, safe to save
//   { ok: false, errors }  -> { fieldName: 'what is wrong' }, sent back as a 400 error

const ORDER_STATUSES = Object.freeze(["Pending", "In Progress", "Completed"]);

const MAX_PRODUCT_NAME_LENGTH = 200;
const MAX_QUANTITY = 1_000_000;

// Matches any capitalization (e.g., "in progress" or "IN PROGRESS") and returns
function normalizeStatus(input) {
  if (typeof input !== "string") return null;
  const wanted = input.trim().toLowerCase();
  return ORDER_STATUSES.find((s) => s.toLowerCase() === wanted) ?? null;
}

// Checks that a string is 'YYYY-MM-DD' AND a real calendar date (rejects fake dates like 2026-02-30)
function isValidIsoDate(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  // Verify JS didn't roll an invalid day (like Feb 30) into the next month
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

// Converts a URL ID like "12" into a positive whole number, or returns null if invalid (e.g., "abc")
function parseOrderId(raw) {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function statusError() {
  return `must be one of: ${ORDER_STATUSES.join(", ")}`;
}

// Validates the request body when creating a new order (POST /api/orders)
function validateCreateOrder(body) {
  if (!isPlainObject(body)) {
    return { ok: false, errors: { body: "must be a JSON object" } };
  }

  const errors = {};
  const { productName, quantity, dueDate, status } = body;

  // Check productName
  const cleanName = typeof productName === "string" ? productName.trim() : "";
  if (!cleanName) {
    errors.productName = "is required and must be non-empty text";
  } else if (cleanName.length > MAX_PRODUCT_NAME_LENGTH) {
    errors.productName = `must be at most ${MAX_PRODUCT_NAME_LENGTH} characters`;
  }

  // Check quantity
  if (!Number.isInteger(quantity) || quantity <= 0) {
    errors.quantity = "is required and must be a positive whole number";
  } else if (quantity > MAX_QUANTITY) {
    errors.quantity = `must be at most ${MAX_QUANTITY}`;
  }

  // Check dueDate
  if (!isValidIsoDate(dueDate)) {
    errors.dueDate =
      "is required and must be a real date in 'YYYY-MM-DD' format";
  }

  // Check optional status (defaults to 'Pending' if omitted)
  let cleanStatus = "Pending";
  if (status !== undefined) {
    cleanStatus = normalizeStatus(status);
    if (!cleanStatus) errors.status = statusError();
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { productName: cleanName, quantity, dueDate, status: cleanStatus },
  };
}

// Validates the request body when updating status (PATCH /api/orders/:id)
function validateStatusUpdate(body) {
  if (!isPlainObject(body)) {
    return { ok: false, errors: { body: "must be a JSON object" } };
  }
  const status = normalizeStatus(body.status);
  if (!status)
    return {
      ok: false,
      errors: { status: `is required and ${statusError()}` },
    };
  return { ok: true, value: { status } };
}

// Validates optional query filter (GET /api/orders?status=...)
function validateStatusFilter(raw) {
  if (raw === undefined) return { ok: true, value: undefined };
  const status = normalizeStatus(raw);
  if (!status) return { ok: false, errors: { status: statusError() } };
  return { ok: true, value: status };
}

// Helper to verify a value is a plain { key: value } object (not null or an array)
function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

module.exports = {
  ORDER_STATUSES,
  normalizeStatus,
  isValidIsoDate,
  parseOrderId,
  validateCreateOrder,
  validateStatusUpdate,
  validateStatusFilter,
};
