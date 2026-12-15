import { useEffect } from "react";
import type { ReactNode } from "react";
import { Agentation } from "agentation";
import { ErrorBoundary } from "@/components/site/error-boundary";
import { PathnameProvider } from "@/lib/navigation";
import { useOverlayHost } from "@/lib/overlay-host";
import { StaticDataProvider } from "@/static-data";
import type { StaticData } from "@/static-data";

/** The feedback toolbar follows an open preview, so it can annotate it. */
function DevFeedback() {
  const host = useOverlayHost();
  return (
    <Agentation endpoint="http://localhost:4747" portalContainer={host ?? undefined} />
  );
}

export function App({
  pathname,
  data,
  children,
}: {
  pathname: string;
  data: StaticData;
  children: ReactNode;
}) {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.uilabHydrated = "true";
    // The stored tab has taken over from the pre-paint bootstrap dataset.
    delete root.dataset.uilabTab;
  }, []);

  return (
    <PathnameProvider pathname={pathname}>
      <StaticDataProvider value={data}>
        <ErrorBoundary>{children}</ErrorBoundary>
        {import.meta.env.DEV && <DevFeedback />}
      </StaticDataProvider>
    </PathnameProvider>
  );
}
