// The store is tested with a fake API module (vi.mock), so we control exactly
// what the "server" returns and can check which calls the store makes.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useOrdersStore } from "@/stores/orders.store";
import { ApiError } from "@/api/http";
import * as ordersApi from "@/api/orders.api";
import type { Order } from "@/types/order";
import { makeOrder, sampleOrders } from "../helpers/orders";

// Replaces every function in orders.api.ts with a vi.fn() for this file.
vi.mock("@/api/orders.api");
const api = vi.mocked(ordersApi);

beforeEach(() => {
  // A fresh, empty Pinia for each test, like the backend's fresh database.
  setActivePinia(createPinia());
  vi.resetAllMocks();
});

describe("loadOrders", () => {
  test("stores every order and marks the first load as done", async () => {
    api.fetchOrders.mockResolvedValue(sampleOrders);
    const store = useOrdersStore();

    await store.loadOrders();

    expect(api.fetchOrders).toHaveBeenCalledWith(); // always all orders, no filter
    expect(store.allOrders).toEqual(sampleOrders);
    expect(store.hasLoaded).toBe(true);
    expect(store.isLoading).toBe(false);
    expect(store.loadError).toBeNull();
  });

  test("a failed reload sets loadError but keeps the orders already shown", async () => {
    api.fetchOrders.mockResolvedValueOnce(sampleOrders);
    api.fetchOrders.mockRejectedValueOnce(
      new ApiError("Can't reach the order server.", 0),
    );
    const store = useOrdersStore();

    await store.loadOrders();
    await store.loadOrders();

    expect(store.loadError?.status).toBe(0);
    expect(store.allOrders).toEqual(sampleOrders);
    expect(store.hasLoaded).toBe(true);
  });

  test("when two loads overlap, only the newer response is kept", async () => {
    // Promises we resolve by hand, to make the first response arrive last.
    let finishFirst!: (orders: Order[]) => void;
    let finishSecond!: (orders: Order[]) => void;
    api.fetchOrders
      .mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)))
      .mockReturnValueOnce(new Promise((resolve) => (finishSecond = resolve)));
    const store = useOrdersStore();

    const first = store.loadOrders();
    const second = store.loadOrders();
    finishSecond([makeOrder({ id: 2, productName: "Newer" })]);
    await second;
    finishFirst([makeOrder({ id: 1, productName: "Older" })]);
    await first;

    expect(store.allOrders.map((o) => o.productName)).toEqual(["Newer"]);
  });
});

describe("filtering", () => {
  test("the filter narrows orders, but countByStatus still counts everything", async () => {
    api.fetchOrders.mockResolvedValue(sampleOrders);
    const store = useOrdersStore();
    await store.loadOrders();

    store.setStatusFilter("Pending");

    expect(store.orders.map((o) => o.id)).toEqual([1]);
    expect(store.countByStatus).toEqual({
      Pending: 1,
      "In Progress": 1,
      Completed: 1,
    });
    expect(api.fetchOrders).toHaveBeenCalledTimes(1); // switching filters needs no request
  });
});

describe("saving", () => {
  test("createOrder sends the input, reloads the list and returns the new order", async () => {
    const created = makeOrder({ id: 6, productName: "Motor Housing M3" });
    api.createOrder.mockResolvedValue(created);
    api.fetchOrders.mockResolvedValue([...sampleOrders, created]);
    const store = useOrdersStore();
    const input = {
      productName: "Motor Housing M3",
      quantity: 300,
      dueDate: "2026-12-15",
    };

    const result = await store.createOrder(input);

    expect(api.createOrder).toHaveBeenCalledWith(input);
    expect(api.fetchOrders).toHaveBeenCalledTimes(1);
    expect(result).toEqual(created);
    expect(store.allOrders).toContainEqual(created);
    expect(store.isSaving).toBe(false);
  });

  test("a failed save throws the ApiError and skips the reload", async () => {
    const error = new ApiError("Order 99 not found", 404);
    api.updateOrderStatus.mockRejectedValue(error);
    const store = useOrdersStore();

    await expect(store.updateOrderStatus(99, "Completed")).rejects.toBe(error);

    expect(api.fetchOrders).not.toHaveBeenCalled();
    expect(store.isSaving).toBe(false);
  });
});
