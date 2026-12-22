import React from "react";
import { createRoot } from "react-dom/client";
import App from "./src/App";
import "./style.css";
import "./garage.css";
import "./workspace.css";
import "./extras.css";

createRoot(document.getElementById("root")).render(<App />);
