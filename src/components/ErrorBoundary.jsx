import { Component } from "react";
import { C } from "../lib/constants";

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ maxWidth: 600, margin: "80px auto", padding: 32, background: C.bgSurface, border: "1px solid " + C.dangerBorder, borderRadius: 12, textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: C.danger, marginBottom: 12 }}>Something went wrong</div>
          <div style={{ fontSize: 13, color: C.text2, marginBottom: 20, fontFamily: "monospace", whiteSpace: "pre-wrap", textAlign: "left", background: C.dangerSoft, padding: 16, borderRadius: 8, maxHeight: 200, overflow: "auto" }}>
            {this.state.error.message}
          </div>
          <button onClick={() => this.setState({ error: null })} style={{ padding: "10px 24px", borderRadius: 8, border: "none", background: C.btnGrad, color: C.gold, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
