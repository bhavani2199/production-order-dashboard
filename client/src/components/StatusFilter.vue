<script setup lang="ts">
import { computed } from "vue";
import { storeToRefs } from "pinia";
import { useOrdersStore } from "@/stores/orders.store";
import { ORDER_STATUSES, type OrderStatus } from "@/types/order";

const store = useOrdersStore();
const { statusFilter, countByStatus, allOrders } = storeToRefs(store);

const options = computed(() => [
  { value: undefined, label: "All", count: allOrders.value.length },
  ...ORDER_STATUSES.map((status: OrderStatus) => ({
    value: status,
    label: status,
    count: countByStatus.value[status],
  })),
]);
</script>

<template>
  <!-- Use toggle buttons with aria-pressed instead of ARIA tabs so standard Tab navigation works without roving tabindex. -->
  <div class="filter" role="group" aria-label="Filter orders by status">
    <button
      v-for="option in options"
      :key="option.label"
      type="button"
      class="filter__button"
      :aria-pressed="statusFilter === option.value"
      @click="store.setStatusFilter(option.value)"
    >
      {{ option.label }}
      <span class="filter__count">{{ option.count }}</span>
    </button>
  </div>
</template>

<style scoped>
.filter {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  padding: 0.25rem;
  background: var(--floor);
  border: 1px solid var(--line);
  border-radius: calc(var(--radius) + 2px);
  inline-size: fit-content;
  max-inline-size: 100%;
}

.filter__button {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-block-size: 2.5rem;
  padding: 0 0.9rem;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: var(--steel);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.filter__button:hover {
  color: var(--ink);
  background: var(--panel-hover);
}

.filter__button[aria-pressed="true"] {
  background: var(--panel);
  color: var(--ink);
  box-shadow:
    0 0 0 1px var(--line),
    0 1px 2px rgb(28 37 48 / 0.08);
}

.filter__count {
  min-inline-size: 1.6em;
  padding: 0 0.35em;
  border-radius: 999px;
  background: var(--track);
  font-size: var(--text-sm);
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.filter__button[aria-pressed="true"] .filter__count {
  background: var(--ink);
  color: var(--panel);
}

@media (max-width: 480px) {
  .filter {
    display: grid;
    grid-template-columns: 1fr 1fr;
    inline-size: 100%;
  }

  .filter__button {
    justify-content: space-between;
    padding: 0 0.75rem;
  }
}
</style>
