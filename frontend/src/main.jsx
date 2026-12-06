import React from "react";
import { createRoot } from "react-dom/client";
import { Store } from "./store";
import App from "./App";
import { AppBoundary, PwaUpdates } from "./AppBoundary";
import "./styles.css";
import "./account.css";
import "./professional.css";
createRoot(document.getElementById("root")).render(
  <AppBoundary>
    <Store>
      <App />
      <PwaUpdates />
    </Store>
  </AppBoundary>,
);
