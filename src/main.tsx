import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { ThreeBackground } from "./components/ThreeBackground";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThreeBackground />
    <App />
  </React.StrictMode>
);
