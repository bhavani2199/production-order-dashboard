// Sample data shared by the tests.
import type { Order } from "@/types/order";

/** Build an order, overriding only the fields a test cares about. */
export function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 1,
    productName: "Aluminium Bracket A12",
    quantity: 500,
    status: "Pending",
    dueDate: "2026-12-14",
    priorityScore: 74,
    createdAt: "2026-12-10 08:00:00",
    ...overrides,
  };
}

/** Three orders, one per status, already sorted highest priority first. */
export const sampleOrders: Order[] = [
  makeOrder({
    id: 3,
    productName: "PCB Control Board v2",
    status: "In Progress",
    priorityScore: 86,
  }),
  makeOrder({
    id: 1,
    productName: "Aluminium Bracket A12",
    status: "Pending",
    priorityScore: 74,
  }),
  makeOrder({
    id: 5,
    productName: "Rubber Seal Kit RS-5",
    status: "Completed",
    priorityScore: 0,
  }),
];
