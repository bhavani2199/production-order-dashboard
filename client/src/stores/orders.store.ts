import { defineStore } from "pinia";
import { computed, ref } from "vue";
import * as ordersApi from "@/api/orders.api";
import { ApiError } from "@/api/http";
import type { CreateOrderInput, Order, OrderStatus } from "@/types/order";

/** Shared store for production orders, client-side filtering, and mutation lifecycle. */
export const useOrdersStore = defineStore("orders", () => {
  /** Full order list from the server, sorted by descending priorityScore. */
  const allOrders = ref<Order[]>([]);
  /** Active status filter (`undefined` shows all statuses). */
  const statusFilter = ref<OrderStatus | undefined>(undefined);
  const isLoading = ref(false);
  /** Distinguishes initial load from background refreshes after data is already rendered. */
  const hasLoaded = ref(false);
  /** True while a create, status update, or delete mutation is in flight. */
  const isSaving = ref(false);
  /** Last failed list fetch error, or `null` when healthy. */
  const loadError = ref<ApiError | null>(null);

  // Filter client-side so summary tiles and filter badges always reflect totals across all statuses.
  const orders = computed(() =>
    statusFilter.value
      ? allOrders.value.filter((order) => order.status === statusFilter.value)
      : allOrders.value,
  );

  /** Total order counts per status across `allOrders` (independent of `statusFilter`). */
  const countByStatus = computed(() => {
    const counts: Record<OrderStatus, number> = {
      Pending: 0,
      "In Progress": 0,
      Completed: 0,
    };
    for (const order of allOrders.value) counts[order.status] += 1;
    return counts;
  });

  // Monotonic counter prevents out-of-order responses from overwriting newer fetches.
  let latestLoadId = 0;

  /** Fetches all orders from the server. */
  async function loadOrders(): Promise<void> {
    const loadId = ++latestLoadId;
    isLoading.value = true;
    try {
      const result = await ordersApi.fetchOrders();
      if (loadId !== latestLoadId) return;
      allOrders.value = result;
      hasLoaded.value = true;
      loadError.value = null;
    } catch (err) {
      if (loadId === latestLoadId) loadError.value = toApiError(err);
    } finally {
      if (loadId === latestLoadId) isLoading.value = false;
    }
  }

  /** Updates the active status filter (`undefined` for all). */
  function setStatusFilter(status: OrderStatus | undefined): void {
    statusFilter.value = status;
  }

  // Re-fetch after every write so server-side priority scoring and sort order stay authoritative.
  async function createOrder(input: CreateOrderInput): Promise<Order> {
    return save(() => ordersApi.createOrder(input));
  }

  async function updateOrderStatus(
    id: number,
    status: OrderStatus,
  ): Promise<Order> {
    return save(() => ordersApi.updateOrderStatus(id, status));
  }

  async function deleteOrder(id: number): Promise<void> {
    return save(() => ordersApi.deleteOrder(id));
  }

  async function save<T>(apiCall: () => Promise<T>): Promise<T> {
    isSaving.value = true;
    try {
      const result = await apiCall();
      await loadOrders();
      return result;
    } finally {
      isSaving.value = false;
    }
  }

  return {
    allOrders,
    orders,
    statusFilter,
    isLoading,
    hasLoaded,
    isSaving,
    loadError,
    countByStatus,
    loadOrders,
    setStatusFilter,
    createOrder,
    updateOrderStatus,
    deleteOrder,
  };
});

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  return new ApiError(
    err instanceof Error ? err.message : "Something went wrong",
    0,
  );
}
