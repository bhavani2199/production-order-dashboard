// Keep these in step with server/src/orders/orders.validation.js and db/schema.sql.

/** Allowed database statuses, in display order. */
export const ORDER_STATUSES = ["Pending", "In Progress", "Completed"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Order {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Calendar date, 'YYYY-MM-DD'. */
  dueDate: string;
  /** 0–100, recalculated by the server for today's date on every GET. */
  priorityScore: number;
  /** UTC timestamp from SQLite, 'YYYY-MM-DD HH:MM:SS'. */
  createdAt: string;
}

/** Body for POST /api/orders (status defaults to 'Pending' on the server). */
export interface CreateOrderInput {
  productName: string;
  quantity: number;
  dueDate: string;
  status?: OrderStatus;
}

/** Field name -> error message from a 400 response (e.g. { quantity: 'must be ...' }). */
export type ValidationDetails = Record<string, string>;

export interface ApiErrorBody {
  error: {
    message: string;
    details?: ValidationDetails;
  };
}
