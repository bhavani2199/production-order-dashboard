<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";
import { storeToRefs } from "pinia";
import { useOrdersStore } from "@/stores/orders.store";
import { useAnnouncer } from "@/composables/useAnnouncer";
import StatusBadge from "./StatusBadge.vue";
import PriorityMeter from "./PriorityMeter.vue";
import { advanceLabel, dueState, formatDate, nextStatus } from "@/utils/orders";
import type { Order } from "@/types/order";

const store = useOrdersStore();
const { orders, statusFilter } = storeToRefs(store);
const { announce } = useAnnouncer();

/** Id of the order whose button was just pressed, to show "Saving…" on that row only. */
const busyId = ref<number | null>(null);
/** Id of the row showing "Yes, delete / Cancel". Only one row at a time. */
const confirmingId = ref<number | null>(null);
const actionError = ref<string | null>(null);

const root = useTemplateRef<HTMLElement>("root");
const heading = useTemplateRef<HTMLElement>("heading");

const emptyMessage = computed(() =>
  statusFilter.value
    ? `No orders are ${statusFilter.value.toLowerCase()} right now.`
    : "No orders yet. Add one with the New order form.",
);

const DUE_NOTE = {
  overdue: "Overdue",
  today: "Due today",
  upcoming: "",
  done: "",
} as const;

// After a row changes, put keyboard focus somewhere sensible so it isn't lost
// when the button the user pressed disappears or the row moves.
async function restoreFocus(orderId: number) {
  await nextTick();
  const row = root.value?.querySelector(`[data-order-id="${orderId}"]`);
  const target =
    row?.querySelector<HTMLElement>('[data-action="advance"]') ??
    row?.querySelector<HTMLElement>('[data-action="delete"]') ??
    heading.value;
  target?.focus();
}

async function advance(order: Order) {
  const target = nextStatus(order.status);
  if (!target || busyId.value !== null) return;

  busyId.value = order.id;
  actionError.value = null;
  try {
    const updated = await store.updateOrderStatus(order.id, target);
    announce(
      `Order #${updated.id}, ${updated.productName}, moved to ${updated.status}. ` +
        `Priority is now ${updated.priorityScore}.`,
    );
  } catch (err) {
    actionError.value = `Could not update order #${order.id}. ${errorText(err)}`;
  } finally {
    busyId.value = null;
    await restoreFocus(order.id);
  }
}

// ----- Delete with an inline confirm on the row -----
// Delete -> the row's buttons become [Yes, delete] [Cancel].
// Focus goes to Cancel, so pressing Enter twice by accident keeps the order.

function focusInRow(orderId: number, action: string) {
  root.value
    ?.querySelector<HTMLElement>(
      `[data-order-id="${orderId}"] [data-action="${action}"]`,
    )
    ?.focus();
}

async function askDelete(order: Order) {
  if (busyId.value !== null) return;
  confirmingId.value = order.id; // any other row's confirm closes automatically
  actionError.value = null;
  announce(
    `Delete order #${order.id}, ${order.productName}? Choose Yes, delete or Cancel.`,
  );
  await nextTick();
  focusInRow(order.id, "cancel-delete");
}

async function cancelDelete(order: Order) {
  if (busyId.value !== null) return;
  confirmingId.value = null;
  announce(`Order #${order.id} kept.`);
  await nextTick();
  focusInRow(order.id, "delete"); // back to the button that opened the confirm
}

async function confirmDelete(order: Order) {
  if (busyId.value !== null) return;

  busyId.value = order.id;
  actionError.value = null;
  try {
    await store.deleteOrder(order.id);
    announce(`Order #${order.id}, ${order.productName}, deleted.`);
  } catch (err) {
    actionError.value = `Could not delete order #${order.id}. ${errorText(err)}`;
  } finally {
    busyId.value = null;
    confirmingId.value = null;
    await restoreFocus(order.id); // the row is gone, so this lands on the heading
  }
}

// Close the confirm if its row disappears (filter change or a reload).
watch(orders, (list) => {
  if (
    confirmingId.value !== null &&
    !list.some((o) => o.id === confirmingId.value)
  ) {
    confirmingId.value = null;
  }
});

function errorText(err: unknown) {
  return err instanceof Error ? err.message : "Try again.";
}
</script>

<template>
  <div ref="root" class="orders-wrap">
    <div class="orders">
      <!-- tabindex="-1" lets us move focus here from code without adding a Tab stop. -->
      <h2 id="orders-title" ref="heading" class="visually-hidden" tabindex="-1">
        Orders
      </h2>

      <p v-if="actionError" class="orders__error" role="alert">
        {{ actionError }}
      </p>

      <p v-if="orders.length === 0" class="orders__empty">{{ emptyMessage }}</p>

      <!--
        On narrow screens the CSS turns each row into a stacked card.
        The explicit role="..." attributes keep the table readable by screen
        readers even after the CSS changes how the rows are displayed.
      -->
      <table
        v-else
        class="orders__table"
        role="table"
        aria-labelledby="orders-title"
      >
        <caption class="visually-hidden">
          Orders, most urgent first
        </caption>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Order</th>
            <th role="columnheader" scope="col">Product</th>
            <th role="columnheader" scope="col" class="num">Qty</th>
            <th role="columnheader" scope="col">Priority</th>
            <th role="columnheader" scope="col">Status</th>
            <th role="columnheader" scope="col">Due</th>
            <th role="columnheader" scope="col">
              <span class="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          <tr
            v-for="order in orders"
            :key="order.id"
            role="row"
            :data-order-id="order.id"
            :class="{
              'is-done': order.status === 'Completed',
              'is-busy': busyId === order.id,
              'is-confirming': confirmingId === order.id,
            }"
          >
            <td role="cell" data-label="Order" class="orders__id">
              #{{ order.id }}
            </td>
            <th
              role="cell"
              scope="row"
              data-label="Product"
              class="orders__product"
            >
              {{ order.productName }}
            </th>
            <td role="cell" data-label="Qty" class="num">
              {{ order.quantity.toLocaleString("en-GB") }}
            </td>
            <td role="cell" data-label="Priority">
              <PriorityMeter :score="order.priorityScore" />
            </td>
            <td role="cell" data-label="Status">
              <StatusBadge :status="order.status" />
            </td>
            <td
              role="cell"
              data-label="Due"
              class="orders__due"
              :data-due="dueState(order)"
            >
              <span>
                {{ formatDate(order.dueDate) }}
                <span v-if="DUE_NOTE[dueState(order)]" class="orders__due-note">
                  {{ DUE_NOTE[dueState(order)] }}
                </span>
              </span>
            </td>
            <td role="cell" class="orders__actions">
              <!--
                Confirm state: shown instead of the normal buttons. Escape cancels.
                The red row plus "Yes, delete" asks the question visually; the
                group label and announcement ask it for screen readers.
              -->
              <div
                v-if="confirmingId === order.id"
                class="orders__action-group orders__confirm"
                role="group"
                :aria-label="`Confirm deletion of order #${order.id}`"
                @keydown.escape="cancelDelete(order)"
              >
                <button
                  type="button"
                  class="button button--danger button--small"
                  data-action="confirm-delete"
                  :aria-disabled="busyId === order.id"
                  :aria-label="`Yes, delete order #${order.id}, ${order.productName}`"
                  @click="confirmDelete(order)"
                >
                  {{ busyId === order.id ? "Deleting…" : "Yes, delete" }}
                </button>
                <button
                  type="button"
                  class="button button--quiet button--small"
                  data-action="cancel-delete"
                  :aria-disabled="busyId === order.id"
                  :aria-label="`Cancel, keep order #${order.id}`"
                  @click="cancelDelete(order)"
                >
                  Cancel
                </button>
              </div>

              <div v-else class="orders__action-group">
                <button
                  v-if="advanceLabel(order.status)"
                  type="button"
                  class="button button--primary button--small"
                  data-action="advance"
                  :aria-disabled="busyId === order.id"
                  :aria-label="`${advanceLabel(order.status)} order #${order.id}, ${order.productName}`"
                  @click="advance(order)"
                >
                  {{
                    busyId === order.id ? "Saving…" : advanceLabel(order.status)
                  }}
                </button>
                <button
                  type="button"
                  class="button button--quiet button--small"
                  data-action="delete"
                  :aria-disabled="busyId === order.id"
                  :aria-label="`Delete order #${order.id}, ${order.productName}`"
                  @click="askDelete(order)"
                >
                  Delete
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
/* The table switches to cards based on its own width (a container query),
   not the screen width, so it works whether or not the form sits beside it. */
.orders-wrap {
  container-type: inline-size;
}

.orders {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow-x: auto; /* safety net: scroll rather than clip if a row is ever too wide */
}

.orders__error {
  margin: 0;
  padding: 0.75rem 1rem;
  border-block-end: 1px solid var(--line);
  border-inline-start: 4px solid var(--danger);
  background: var(--danger-tint);
  color: var(--danger-strong);
}

.orders__empty {
  margin: 0;
  padding: 2.5rem 1.25rem;
  text-align: center;
  color: var(--steel);
}

.orders__table {
  inline-size: 100%;
  border-collapse: collapse;
}

.orders__table th,
.orders__table td {
  padding: 0.65rem 0.6rem;
  text-align: start;
  vertical-align: middle;
}

.orders__table thead th {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--steel);
  background: var(--floor);
  border-block-end: 1px solid var(--line);
  white-space: nowrap;
}

.orders__table tbody tr + tr {
  border-block-start: 1px solid var(--line);
}

.orders__table tbody tr:hover {
  background: var(--panel-hover);
}

.orders__table .num {
  text-align: end;
  font-variant-numeric: tabular-nums;
}

.orders__id {
  color: var(--steel);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.orders__product {
  min-inline-size: 8rem;
  font-weight: 600;
}

.orders__due {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.orders__due-note {
  display: block;
  font-size: var(--text-sm);
  font-weight: 600;
}

.orders__due[data-due="overdue"] .orders__due-note {
  color: var(--danger-strong);
}

.orders__due[data-due="today"] .orders__due-note {
  color: var(--ink);
}

/* Flex goes on a wrapper: display:flex on the <td> itself would stop it
   behaving like a table cell. */
.orders__action-group {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
  white-space: nowrap;
}

/* The row being confirmed gets a red edge so it's clear which one will go. */
.orders__table tbody tr.is-confirming {
  background: var(--danger-tint);
  box-shadow: inset 4px 0 0 var(--danger);
}

.orders__confirm {
  align-items: center;
}

/* Finished orders fade back so open work stands out. */
.is-done .orders__product,
.is-done .orders__due,
.is-done .num {
  color: var(--steel);
}

.is-busy {
  opacity: 0.6;
}

/* ----- Narrow space: each row becomes a card ----- */
@container (max-width: 720px) {
  .orders {
    background: transparent;
    border: 0;
    overflow: visible;
  }

  /* Hide the header row visually; the data-label on each cell replaces it. */
  .orders__table thead {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .orders__table,
  .orders__table tbody,
  .orders__table tbody tr,
  .orders__table th,
  .orders__table td {
    display: block;
  }

  .orders__table tbody tr {
    padding: 0.9rem 1rem;
    margin-block-end: 0.75rem;
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }

  .orders__table tbody tr + tr {
    border-block-start: 1px solid var(--line);
  }

  .orders__table th,
  .orders__table td {
    padding: 0.2rem 0;
  }

  /* Label on the left, value on the right. */
  .orders__table td[data-label] {
    display: grid;
    grid-template-columns: 5.5rem minmax(0, 1fr);
    align-items: center;
    gap: 0.75rem;
  }

  .orders__table td[data-label]::before {
    content: attr(data-label);
    color: var(--steel);
    font-size: var(--text-sm);
  }

  .orders__table td[data-label] > * {
    justify-self: start;
  }

  /* The id and product name form the card's heading. */
  .orders__table td.orders__id {
    display: block;
    font-size: var(--text-sm);
  }

  .orders__table td.orders__id::before {
    content: none;
  }

  .orders__product {
    font-size: var(--text-lg);
    padding-block-end: 0.4rem !important;
  }

  .orders__table .num {
    text-align: start;
  }

  .orders__due-note {
    display: inline;
    margin-inline-start: 0.5rem;
  }

  .orders__table td.orders__actions {
    padding-block-start: 0.75rem;
  }

  .orders__action-group {
    justify-content: stretch;
    gap: 0.5rem;
  }

  .orders__action-group .button {
    flex: 1;
  }

  .orders__table tbody tr.is-confirming {
    border-color: var(--danger);
  }
}
</style>
