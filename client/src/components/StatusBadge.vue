<script setup lang="ts">
import type { OrderStatus } from "@/types/order";

defineProps<{ status: OrderStatus }>();
</script>

<template>
  <!-- The text itself carries the meaning; the colour is extra. -->
  <span class="status-badge" :data-status="status">{{ status }}</span>
</template>

<style scoped>
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.4em;
  padding: 0.15rem 0.6rem 0.15rem 0.5rem;
  border-radius: 999px;
  font-size: var(--text-sm);
  font-weight: 600;
  white-space: nowrap;
  border: 1px solid transparent;
}

.status-badge::before {
  content: "";
  width: 0.5em;
  height: 0.5em;
  border-radius: 50%;
  background: currentColor;
}

.status-badge[data-status="Pending"] {
  color: var(--steel);
  background: var(--floor);
  border-color: var(--line);
}

.status-badge[data-status="In Progress"] {
  color: var(--action-strong);
  background: var(--action-tint);
}

.status-badge[data-status="Completed"] {
  color: var(--done);
  background: var(--done-tint);
}
</style>
