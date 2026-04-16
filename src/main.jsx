import React from "react";
import { createRoot } from "react-dom/client";
import QAMasterBot from "./QAMasterBot";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <QAMasterBot />
  </React.StrictMode>
);
