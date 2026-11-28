import { Component } from "react";
import type { ReactNode } from "react";

const isStaleChunk = (error: Error) =>
  /ChunkLoadError|Failed to load chunk|Loading chunk|error loading dynamically imported module/i.test(
    `${error.name} ${error.message}`,
  );

type ErrorBoundaryState = { error: Error | null };

/** Last-resort render boundary; stale deploy chunks reload onto the current build. */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error) {
    if (!isStaleChunk(error)) {
      return;
    }
    try {
      const key = "tuffer-ui:reloaded";
      if (Date.now() - Number(sessionStorage.getItem(key) ?? 0) < 60_000) {
        return;
      }
      sessionStorage.setItem(key, String(Date.now()));
    } catch {
      // Storage can be blocked in private browsing; reloading is still safe.
    }
    location.reload();
  }

  reset = () => this.setState({ error: null });

  override render() {
    const { error } = this.state;
    if (!error) {
      return this.props.children;
    }
    return (
      <main
        style={{
          maxWidth: 480,
          margin: "20vh auto",
          padding: "0 16px",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <h1 style={{ fontSize: 24, fontWeight: 600 }}>Something went wrong</h1>
        <p style={{ color: "#a3a3a3" }}>Reload to get the latest version of the site.</p>
        <button
          type="button"
          onClick={() => (isStaleChunk(error) ? location.reload() : this.reset())}
          style={{
            marginTop: 16,
            height: 40,
            padding: "0 20px",
            borderRadius: 999,
            border: 0,
            background: "#f5f5f5",
            color: "#0b0b0b",
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          Reload
        </button>
      </main>
    );
  }
}
