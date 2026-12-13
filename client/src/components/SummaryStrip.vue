<script setup lang="ts">
import { computed } from "vue";
import { storeToRefs } from "pinia";
import { useOrdersStore } from "@/stores/orders.store";
import { daysUntil } from "@/utils/orders";

const { allOrders } = storeToRefs(useOrdersStore());

const stats = computed(() => {
  const open = allOrders.value.filter((o) => o.status !== "Completed");
  return [
    { label: "Open orders", value: open.length, alert: false },
    {
      label: "Overdue",
      value: open.filter((o) => daysUntil(o.dueDate) < 0).length,
      alert: true,
    },
    {
      label: "Due in the next 7 days",
      value: open.filter((o) => {
        const days = daysUntil(o.dueDate);
        return days >= 0 && days <= 7;
      }).length,
      alert: false,
    },
    {
      label: "Units in progress",
      value: allOrders.value
        .filter((o) => o.status === "In Progress")
        .reduce((sum, o) => sum + o.quantity, 0),
      alert: false,
    },
  ];
});
</script>

<template>
  <section class="summary" aria-label="Order summary">
    <dl class="summary__list">
      <div
        v-for="stat in stats"
        :key="stat.label"
        class="summary__item"
        :class="{ 'summary__item--alert': stat.alert && stat.value > 0 }"
      >
        <dt>{{ stat.label }}</dt>
        <dd>{{ stat.value.toLocaleString("en-GB") }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.summary__list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin: 0;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
}

.summary__item {
  display: flex;
  flex-direction: column-reverse;
  gap: 0.15rem;
  padding: 0.9rem 1.25rem;
}

.summary__item + .summary__item {
  border-inline-start: 1px solid var(--line);
}

.summary__item dt {
  font-size: var(--text-sm);
  color: var(--steel);
}

.summary__item dd {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--text-2xl);
  font-weight: 600;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}

/* Highlight the Overdue tile only when at least one open order is past due. */
.summary__item--alert {
  box-shadow: inset 0 -4px 0 var(--signal);
}

@media (max-width: 720px) {
  .summary__list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .summary__item:nth-child(3) {
    border-inline-start: 0;
  }

  .summary__item:nth-child(n + 3) {
    border-block-start: 1px solid var(--line);
  }

  .summary__item {
    padding: 0.75rem 1rem;
  }
}
</style>
