import { createApp } from "vue";
import App from "./App.vue";

const app = createApp(App);
// Component init/render/patch timings in the devtools Performance panel (dev builds only).
app.config.performance = import.meta.env.DEV;
app.mount("#taskbolt");
