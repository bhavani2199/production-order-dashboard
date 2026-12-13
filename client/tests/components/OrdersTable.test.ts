// OrdersTable reads orders from the store, so each test loads sample orders
// into a fresh store (through the faked API) before mounting the table.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import OrdersTable from "@/components/OrdersTable.vue";
import { useOrdersStore } from "@/stores/orders.store";
import * as ordersApi from "@/api/orders.api";
import { makeOrder, sampleOrders } from "../helpers/orders";

vi.mock("@/api/orders.api");
const api = vi.mocked(ordersApi);

let wrapper: VueWrapper;

beforeEach(async () => {
  vi.resetAllMocks();
  api.fetchOrders.mockResolvedValue(sampleOrders);

  const pinia = createPinia();
  setActivePinia(pinia);
  await useOrdersStore().loadOrders();

  wrapper = mount(OrdersTable, {
    global: { plugins: [pinia] },
    attachTo: document.body,
  });
});

afterEach(() => {
  wrapper.unmount();
});

/** Find a button inside the row for order `id`, e.g. button(1, 'delete'). */
const button = (id: number, action: string) =>
  wrapper.find(`[data-order-id="${id}"] [data-action="${action}"]`);

describe("OrdersTable", () => {
  test('"Start" on a Pending order moves it to In Progress', async () => {
    api.updateOrderStatus.mockResolvedValue(
      makeOrder({ id: 1, status: "In Progress" }),
    );

    expect(button(1, "advance").text()).toBe("Start");
    await button(1, "advance").trigger("click");
    await flushPromises();

    expect(api.updateOrderStatus).toHaveBeenCalledWith(1, "In Progress");
  });

  test("Delete then Cancel keeps the order and returns focus to Delete", async () => {
    await button(1, "delete").trigger("click");
    await flushPromises();

    // The confirm replaces the row's buttons, with focus on Cancel.
    expect(button(1, "confirm-delete").exists()).toBe(true);
    expect(document.activeElement).toBe(button(1, "cancel-delete").element);

    await button(1, "cancel-delete").trigger("click");
    await flushPromises();

    expect(api.deleteOrder).not.toHaveBeenCalled();
    expect(button(1, "confirm-delete").exists()).toBe(false);
    expect(document.activeElement).toBe(button(1, "delete").element);
  });

  test('Delete then "Yes, delete" deletes that order', async () => {
    api.deleteOrder.mockResolvedValue(undefined);

    await button(1, "delete").trigger("click");
    await flushPromises();
    await button(1, "confirm-delete").trigger("click");
    await flushPromises();

    expect(api.deleteOrder).toHaveBeenCalledWith(1);
  });
});
