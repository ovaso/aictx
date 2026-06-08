import { AppLayout } from "./components/AppLayout";
import { hydrateRoute, renderRoute } from "./router";

import "./styles.css";

const root = document.querySelector<HTMLDivElement>("#app");

if (!root) {
  throw new Error("Missing #app root element");
}

const appRoot = root;

function render(): void {
  appRoot.innerHTML = AppLayout(renderRoute());
  void hydrateRoute();
}

window.addEventListener("hashchange", render);
render();
