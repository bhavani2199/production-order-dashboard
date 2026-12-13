import { createApp } from "vue";
import { createPinia } from "pinia";
import "./style.css";
import App from "./App.vue";

// Like wrapping a React app in <Provider>: every component can now use stores.
createApp(App).use(createPinia()).mount("#app");
