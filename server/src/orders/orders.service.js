// Priority score: 0 (least urgent) to 100 (most urgent).
//   Completed orders always score 0: they need no more work.
//   Quantity part (max 40): grows linearly, full points at QUANTITY_CAP units or more.
//   Due-date part (max 60): full points when due today or overdue,
//                           shrinking to 0 at DUE_WINDOW_DAYS or more away.

const QUANTITY_WEIGHT = 40;
const DUE_DATE_WEIGHT = 60;
const QUANTITY_CAP = 1000;
const DUE_WINDOW_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const COMPLETED_STATUS = "Completed";

function calculatePriorityScore(
  { quantity, dueDate, status },
  today = new Date(),
) {
  if (status === COMPLETED_STATUS) {
    return 0;
  }

  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new TypeError("quantity must be a positive integer");
  }

  const daysUntilDue = daysBetween(today, dueDate);

  const quantityPart =
    (Math.min(quantity, QUANTITY_CAP) / QUANTITY_CAP) * QUANTITY_WEIGHT;

  let dueDatePart;
  if (daysUntilDue <= 0) {
    dueDatePart = DUE_DATE_WEIGHT; // due today or overdue
  } else if (daysUntilDue >= DUE_WINDOW_DAYS) {
    dueDatePart = 0;
  } else {
    dueDatePart = DUE_DATE_WEIGHT * (1 - daysUntilDue / DUE_WINDOW_DAYS);
  }

  return Math.round(quantityPart + dueDatePart);
}

// Whole calendar days from `today` (local date) to `dueDate`.
// Negative means overdue. Uses UTC maths on calendar dates so daylight
// saving and time-of-day never shift the result.
function daysBetween(today, dueDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate ?? "");
  if (!match) {
    throw new TypeError("dueDate must be a 'YYYY-MM-DD' string");
  }
  const [, y, m, d] = match.map(Number);
  const due = Date.UTC(y, m - 1, d);

  const check = new Date(due);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    throw new TypeError(`dueDate is not a real calendar date: ${dueDate}`);
  }

  const start = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  return Math.round((due - start) / MS_PER_DAY);
}

module.exports = {
  calculatePriorityScore,
  QUANTITY_WEIGHT,
  DUE_DATE_WEIGHT,
  QUANTITY_CAP,
  DUE_WINDOW_DAYS,
};
