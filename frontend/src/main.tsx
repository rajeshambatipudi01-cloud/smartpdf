import React, { Component, type ErrorInfo, type ReactNode } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import "./theme.css";

type BoundaryState = { hasError: boolean; message: string };
class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : "An unexpected application error occurred.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("SmartPDF application error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main role="alert" style={{ maxWidth: 680, margin: "12vh auto", padding: 24, fontFamily: "system-ui, sans-serif" }}>
          <h1>SmartPDF needs to recover</h1>
          <p>A screen failed to render. Your locally saved drafts and files have not been intentionally cleared.</p>
          <details style={{ margin: "16px 0" }}>
            <summary>Technical details</summary>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{this.state.message}</pre>
          </details>
          <button type="button" onClick={() => window.location.reload()} style={{ padding: "10px 16px", cursor: "pointer" }}>Reload SmartPDF</button>
        </main>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
);
