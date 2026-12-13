import { nextTick, ref } from "vue";

// Module-scoped ref shared across all callers and rendered by App.vue's aria-live region.
const message = ref("");

/** Publishes polite screen-reader status announcements without shifting keyboard focus. */
export function useAnnouncer() {
  async function announce(text: string): Promise<void> {
    // Reset first so consecutive identical messages still trigger a DOM mutation and announcement.
    message.value = "";
    await nextTick();
    message.value = text;
  }

  return { message, announce };
}
