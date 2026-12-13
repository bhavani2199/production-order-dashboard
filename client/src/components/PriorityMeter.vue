<script setup lang="ts">
import { computed } from "vue";
import { priorityLevel } from "@/utils/orders";

const props = defineProps<{ score: number }>();

const level = computed(() => priorityLevel(props.score));
</script>

<template>
  <span class="priority" :data-level="level">
    <!-- Decorative progress bar; numeric score and text label provide accessible meaning. -->
    <span class="priority__track" aria-hidden="true">
      <span class="priority__fill" :style="{ inlineSize: `${score}%` }"></span>
    </span>
    <span class="priority__value">{{ score }}</span>
    <span class="priority__level">{{ level }}</span>
  </span>
</template>

<style scoped>
.priority {
  display: inline-grid;
  grid-template-columns: 3.75rem 2ch auto;
  align-items: center;
  gap: 0.5rem;
  font-variant-numeric: tabular-nums;
}

.priority__track {
  block-size: 0.5rem;
  border-radius: 2px;
  background: var(--track);
  overflow: hidden;
}

.priority__fill {
  display: block;
  block-size: 100%;
  background: var(--steel-light);
  transition: inline-size 300ms ease;
}

.priority[data-level="Medium"] .priority__fill {
  background: var(--steel);
}

.priority[data-level="High"] .priority__fill {
  background: var(--signal);
  box-shadow: inset 0 0 0 1px var(--signal-edge);
}

.priority__value {
  font-weight: 700;
  text-align: end;
}

.priority__level {
  font-size: var(--text-sm);
  color: var(--steel);
}

.priority[data-level="High"] .priority__level {
  color: var(--ink);
  font-weight: 600;
}

@media (prefers-reduced-motion: reduce) {
  .priority__fill {
    transition: none;
  }
}
</style>
