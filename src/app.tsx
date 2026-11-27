import type { ReactNode } from "react";
import { ErrorBoundary } from "@/components/site/error-boundary";
import { PathnameProvider } from "@/lib/navigation";
import { StaticDataProvider, type StaticData } from "@/src/static-data";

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
      </StaticDataProvider>
    </PathnameProvider>
  );
}
