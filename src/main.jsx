import React from "react";
import { createRoot } from "react-dom/client";
import QAMasterBot from "./QAMasterBot";
import ErrorBoundary from "./components/ErrorBoundary";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QAMasterBot />
    </ErrorBoundary>
  </React.StrictMode>
);
