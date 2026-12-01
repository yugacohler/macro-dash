import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/fraunces/latin-400.css";
import "@fontsource/fraunces/latin-500.css";
import "@fontsource/fraunces/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/outfit/latin-300.css";
import "@fontsource/outfit/latin-400.css";
import "@fontsource/outfit/latin-500.css";
import { App } from "./App";
import { parsePrototype } from "./prototypes/selectPrototype";
import { TemporalRibbon } from "./prototypes/temporal-ribbon/TemporalRibbon";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element #root is missing");

const prototype = parsePrototype(window.location.search);

createRoot(root).render(
  <StrictMode>{prototype === "ribbon" ? <TemporalRibbon /> : <App />}</StrictMode>,
);
