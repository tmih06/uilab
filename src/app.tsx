import { ErrorBoundary } from "@/components/site/error-boundary";
import { PathnameProvider } from "@/lib/navigation";
import { matchRoute, routeElement } from "@/src/routes";
import { StaticDataProvider, type StaticData } from "@/src/static-data";

export function App({ pathname, data }: { pathname: string; data: StaticData }) {
  const route = matchRoute(pathname);
  return (
    <PathnameProvider pathname={pathname}>
      <StaticDataProvider value={data}>
        <ErrorBoundary>{routeElement(route)}</ErrorBoundary>
      </StaticDataProvider>
    </PathnameProvider>
  );
}
