// Every call to /api/orders. Components and stores import these functions
// instead of calling fetch() themselves.

import { request } from "./http";
import type { CreateOrderInput, Order, OrderStatus } from "@/types/order";

/** GET /api/orders — highest priorityScore first. Optional status filter. */
export function fetchOrders(status?: OrderStatus): Promise<Order[]> {
  return request<Order[]>("/orders", { query: { status } });
}

/** POST /api/orders — returns the saved order (with id and priorityScore). */
export function createOrder(input: CreateOrderInput): Promise<Order> {
  return request<Order>("/orders", { method: "POST", body: input });
}

/** PATCH /api/orders/:id — returns the order with its new status and score. */
export function updateOrderStatus(
  id: number,
  status: OrderStatus,
): Promise<Order> {
  return request<Order>(`/orders/${id}`, { method: "PATCH", body: { status } });
}

/** DELETE /api/orders/:id — resolves with nothing on success (204). */
export function deleteOrder(id: number): Promise<void> {
  return request<void>(`/orders/${id}`, { method: "DELETE" });
}
