/// <reference types="vite/client" />

// Types for the environment variables used in src/. Vite only exposes
// variables starting with VITE_ to frontend code.
interface ImportMetaEnv {
  /** Full API URL for deployed builds, e.g. https://api.example.com/api. Defaults to '/api'. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
