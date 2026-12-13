import type { Order, OrderStatus } from "@/types/order";

const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  Pending: "In Progress",
  "In Progress": "Completed",
  Completed: null,
};

/** Returns the next status in the workflow (`Pending -> In Progress -> Completed`), or `null` if finished. */
export function nextStatus(status: OrderStatus): OrderStatus | null {
  return NEXT_STATUS[status];
}

/** Returns the action button label for advancing an order's status, or `null` if completed. */
export function advanceLabel(status: OrderStatus): string | null {
  if (status === "Pending") return "Start";
  if (status === "In Progress") return "Complete";
  return null;
}

export type PriorityLevel = "High" | "Medium" | "Low";

export function priorityLevel(score: number): PriorityLevel {
  if (score >= 70) return "High";
  if (score >= 40) return "Medium";
  return "Low";
}

/** Returns the local calendar date as `YYYY-MM-DD`. */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseIsoDate(isoDate: string): [number, number, number] {
  const [y = 0, m = 1, d = 1] = isoDate.split("-").map(Number);
  return [y, m, d];
}

/** Whole calendar days from today until `dueDate` (negative when overdue). */
export function daysUntil(dueDate: string, now: Date = new Date()): number {
  const [y, m, d] = parseIsoDate(dueDate);
  // Normalize both dates to UTC midnight so DST transitions cannot skew the day count.
  const due = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86_400_000);
}

export type DueState = "overdue" | "today" | "upcoming" | "done";

export function dueState(order: Order, now: Date = new Date()): DueState {
  if (order.status === "Completed") return "done";
  const days = daysUntil(order.dueDate, now);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  return "upcoming";
}

/** Formats `YYYY-MM-DD` as `18 Dec 2026` using local date parts to avoid UTC off-by-one shifts. */
export function formatDate(isoDate: string): string {
  const [y, m, d] = parseIsoDate(isoDate);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
