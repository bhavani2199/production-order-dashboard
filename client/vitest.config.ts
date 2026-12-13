// Test settings. It reuses vite.config.ts, so tests understand '@/...' imports
// and .vue files exactly like the app does.
import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // A simulated browser (document, window, focus) for component tests.
      environment: "jsdom",
      include: ["tests/**/*.test.ts"],
      // Undo vi.fn() / vi.spyOn() changes after every test so tests stay independent.
      restoreMocks: true,
      unstubGlobals: true,
    },
  }),
);
