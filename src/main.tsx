import React from "react";
import ReactDOM from "react-dom/client";
import { BootstrapApp } from "./BootstrapApp";
import { applyUkuranTulisan, readUkuranTulisan } from "./lib/ukuran-tulisan";
import "./styles/globals.css";

applyUkuranTulisan(readUkuranTulisan());

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <BootstrapApp />
  </React.StrictMode>
);
