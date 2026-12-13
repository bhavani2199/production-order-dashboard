<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useOrdersStore } from "@/stores/orders.store";
import { useAnnouncer } from "@/composables/useAnnouncer";
import { isUnreachable } from "@/api/http";
import SummaryStrip from "@/components/SummaryStrip.vue";
import StatusFilter from "@/components/StatusFilter.vue";
import OrderForm from "@/components/OrderForm.vue";
import OrdersTable from "@/components/OrdersTable.vue";

const store = useOrdersStore();
const { isLoading, hasLoaded, loadError } = storeToRefs(store);
const { message: announcement } = useAnnouncer();

const today = new Date().toLocaleDateString("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

// Escalate the initial loading message if the server takes longer than 3 seconds to respond.
const isSlow = ref(false);
let slowTimer: ReturnType<typeof setTimeout> | undefined;

watch(
  isLoading,
  (loading) => {
    clearTimeout(slowTimer);
    isSlow.value = false;
    if (loading && !hasLoaded.value) {
      slowTimer = setTimeout(() => (isSlow.value = true), 3000);
    }
  },
  { immediate: true },
);

const backendDown = computed(() => isUnreachable(loadError.value));

onMounted(() => store.loadOrders());
onBeforeUnmount(() => clearTimeout(slowTimer));
</script>

<template>
  <a class="skip-link" href="#orders-section">Skip to orders</a>

  <header class="app-header">
    <div class="app-header__inner">
      <div>
        <h1 class="app-header__title">Production orders</h1>
        <p class="app-header__date">{{ today }}</p>
      </div>
      <button
        type="button"
        class="button button--quiet"
        :aria-disabled="isLoading"
        @click="!isLoading && store.loadOrders()"
      >
        {{ isLoading && hasLoaded ? "Refreshing…" : "Refresh" }}
      </button>
    </div>
  </header>

  <main class="app-main">
    <!-- Keep previously loaded orders visible on refresh failures while surfacing a retry banner. -->
    <div v-if="loadError" class="banner" role="alert">
      <div>
        <p class="banner__title">
          {{
            hasLoaded
              ? "Orders may be out of date."
              : "Orders could not be loaded."
          }}
        </p>
        <p class="banner__text">{{ loadError.message }}</p>
        <p v-if="backendDown" class="banner__text">
          Start it with <code>npm run dev</code> in the
          <code>server</code> folder, then try again.
        </p>
      </div>
      <button
        type="button"
        class="button button--primary"
        :aria-disabled="isLoading"
        @click="!isLoading && store.loadOrders()"
      >
        {{ isLoading ? "Trying again…" : "Try again" }}
      </button>
    </div>

    <SummaryStrip v-if="hasLoaded" />

    <div class="app-layout">
      <aside class="app-layout__side">
        <OrderForm />
      </aside>

      <section
        id="orders-section"
        class="app-layout__main"
        aria-labelledby="orders-title"
      >
        <StatusFilter v-if="hasLoaded" />

        <!-- Only show full-panel loader before the first successful fetch. -->
        <div
          v-if="!hasLoaded && !loadError"
          class="loading"
          role="status"
          aria-live="polite"
        >
          <span class="loading__bar" aria-hidden="true"></span>
          <p>
            {{
              isSlow
                ? "Still waiting for the order server. It may be starting up."
                : "Loading orders…"
            }}
          </p>
        </div>

        <OrdersTable v-if="hasLoaded" />
      </section>
    </div>
  </main>

  <!-- Persistent live region for screen-reader status announcements (populated via useAnnouncer). -->
  <div
    class="visually-hidden"
    role="status"
    aria-live="polite"
    aria-atomic="true"
  >
    {{ announcement }}
  </div>
</template>

<style scoped>
.skip-link {
  position: absolute;
  inset-inline-start: 1rem;
  inset-block-start: -3rem;
  z-index: 10;
  padding: 0.6rem 1rem;
  background: var(--ink);
  color: var(--panel);
  border-radius: var(--radius);
  font-weight: 600;
}

.skip-link:focus {
  inset-block-start: 1rem;
}

.app-header {
  background: var(--ink);
  color: var(--panel);
  border-block-end: 4px solid var(--signal);
}

.app-header__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  max-inline-size: var(--page-width);
  margin-inline: auto;
  padding: 1.25rem var(--gutter);
}

.app-header__title {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--text-2xl);
  font-weight: 600;
  line-height: 1.1;
}

.app-header__date {
  margin: 0.2rem 0 0;
  color: var(--steel-light);
}

.app-header .button--quiet {
  color: var(--panel);
  border-color: rgb(255 255 255 / 0.35);
  background: transparent;
}

.app-header .button--quiet:hover {
  background: rgb(255 255 255 / 0.1);
}

.app-main {
  display: grid;
  gap: 1.25rem;
  max-inline-size: var(--page-width);
  margin-inline: auto;
  padding: 1.5rem var(--gutter) 3rem;
}

.app-layout {
  display: grid;
  grid-template-columns: 18rem minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}

.app-layout__side {
  position: sticky;
  inset-block-start: 1rem;
}

.app-layout__main {
  display: grid;
  gap: 0.9rem;
  min-inline-size: 0;
}

.banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.25rem;
  background: var(--danger-tint);
  border: 1px solid var(--danger);
  border-inline-start-width: 6px;
  border-radius: var(--radius);
}

.banner__title {
  margin: 0;
  font-weight: 700;
  color: var(--danger-strong);
}

.banner__text {
  margin: 0.2rem 0 0;
}

.banner code {
  padding: 0.05em 0.35em;
  border-radius: 3px;
  background: var(--panel);
  font-size: 0.92em;
}

.loading {
  padding: 2.5rem 1.25rem;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  text-align: center;
  color: var(--steel);
}

.loading p {
  margin: 0.9rem 0 0;
}

.loading__bar {
  display: block;
  inline-size: 8rem;
  block-size: 4px;
  margin-inline: auto;
  border-radius: 2px;
  background: linear-gradient(
      90deg,
      var(--track) 0 35%,
      var(--steel) 35% 65%,
      var(--track) 65%
    )
    0 0 / 300% 100%;
  animation: loading-slide 1.2s linear infinite;
}

@keyframes loading-slide {
  to {
    background-position: -150% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .loading__bar {
    animation: none;
    background: var(--steel);
  }
}

@media (max-width: 1100px) {
  .app-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .app-layout__side {
    position: static;
  }
}

@media (max-width: 560px) {
  .banner {
    flex-direction: column;
    align-items: stretch;
  }

  .app-header__date {
    font-size: var(--text-sm);
  }
}
</style>
