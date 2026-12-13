// Component tests: mount() renders OrderForm into the simulated browser
// (jsdom), then we type, submit and check what the user would see.
// The real store is used; only the API module is faked.
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import OrderForm from "@/components/OrderForm.vue";
import { ApiError } from "@/api/http";
import * as ordersApi from "@/api/orders.api";
import { makeOrder } from "../helpers/orders";

vi.mock("@/api/orders.api");
const api = vi.mocked(ordersApi);

let pinia: Pinia;
let wrapper: VueWrapper;

beforeEach(() => {
  vi.resetAllMocks();
  api.fetchOrders.mockResolvedValue([]);
  pinia = createPinia();
  setActivePinia(pinia);
  // attachTo puts the form in the real document, so focus can be checked.
  wrapper = mount(OrderForm, {
    global: { plugins: [pinia] },
    attachTo: document.body,
  });
});

afterEach(() => {
  wrapper.unmount();
});

const errorTexts = () => wrapper.findAll(".field__error").map((e) => e.text());

describe("OrderForm", () => {
  test("an empty submit shows an error for each field, focuses the first one and sends nothing", async () => {
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(errorTexts()).toEqual([
      "Enter a product name.",
      "Enter a quantity.",
      "Choose a due date.",
    ]);
    expect(wrapper.find("#productName").attributes("aria-invalid")).toBe(
      "true",
    );
    expect(document.activeElement?.id).toBe("productName");
    expect(api.createOrder).not.toHaveBeenCalled();
  });

  test("a valid submit sends a trimmed name and a numeric quantity, then clears the form", async () => {
    api.createOrder.mockResolvedValue(
      makeOrder({ id: 6, productName: "Motor Housing M3" }),
    );

    await wrapper.find("#productName").setValue("  Motor Housing M3  ");
    await wrapper.find("#quantity").setValue("300");
    await wrapper.find("#dueDate").setValue("2026-12-15");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(api.createOrder).toHaveBeenCalledWith({
      productName: "Motor Housing M3",
      quantity: 300,
      dueDate: "2026-12-15",
    });
    expect(
      (wrapper.find("#productName").element as HTMLInputElement).value,
    ).toBe("");
    expect(errorTexts()).toEqual([]);
  });

  test("errors returned by the server appear next to the matching field", async () => {
    api.createOrder.mockRejectedValue(
      new ApiError("Validation failed", 400, {
        quantity: "must be at most 1000000",
      }),
    );

    await wrapper.find("#productName").setValue("Gear");
    await wrapper.find("#quantity").setValue("5");
    await wrapper.find("#dueDate").setValue("2026-12-15");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.find("#quantity-error").text()).toBe(
      "must be at most 1000000",
    );
    expect(wrapper.find("#quantity").attributes("aria-invalid")).toBe("true");
    expect(document.activeElement?.id).toBe("quantity");
  });
});
