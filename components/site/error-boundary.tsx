import { ArrowClockwise } from "@phosphor-icons/react";
import { Component } from "react";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/empty-state";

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
      const key = "uilab:reloaded";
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
      <main className="mx-auto flex min-h-dvh w-full max-w-md items-center px-4 py-16">
        <EmptyState
          tone="error"
          title="Something went wrong"
          description="Reload to get the latest version of the site."
          action={{
            label: "Reload",
            icon: ArrowClockwise,
            iconWeight: "bold",
            onClick: () => (isStaleChunk(error) ? location.reload() : this.reset()),
          }}
          className="w-full"
        />
      </main>
    );
  }
}
