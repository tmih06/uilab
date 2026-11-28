import type { ReactNode } from "react";
import { Agentation } from "agentation";
import { ErrorBoundary } from "@/components/site/error-boundary";
import { PathnameProvider } from "@/lib/navigation";
import { StaticDataProvider } from "@/src/static-data";
import type { StaticData } from "@/src/static-data";

export function App({
  pathname,
  data,
  children,
}: {
  pathname: string;
  data: StaticData;
  children: ReactNode;
}) {
  return (
    <PathnameProvider pathname={pathname}>
      <StaticDataProvider value={data}>
        <ErrorBoundary>{children}</ErrorBoundary>
        {import.meta.env.DEV && <Agentation endpoint="http://localhost:4747" />}
      </StaticDataProvider>
    </PathnameProvider>
  );
}
