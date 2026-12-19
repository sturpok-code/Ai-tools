import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./src/workspace/AppView.js";
import { initialize } from "./src/auth/session.js";
async function start() {
  const session = await initialize();
  createRoot(document.getElementById("root")).render(
    React.createElement(App, session),
  );
}
start().catch(() => {
  document.getElementById("root").textContent =
    "Contact IT · Sazinieties ar IT";
});
