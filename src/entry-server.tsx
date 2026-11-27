import { prerenderToNodeStream } from "react-dom/static.node";
import { App } from "@/src/app";
import { getStaticRoutes, matchRoute, routeElement } from "@/src/routes";
import { loadStaticData } from "@/src/server-data";
import type { StaticData } from "@/src/static-data";

async function streamToString(stream: NodeJS.ReadableStream) {
  const decoder = new TextDecoder();
  let html = "";
  for await (const chunk of stream) {
    html += decoder.decode(chunk as Uint8Array, { stream: true });
  }
  return html + decoder.decode();
}

/** Renders one route with native React; only browser hydration uses Redact. */
export async function renderApp(pathname: string, data: StaticData) {
  const errors: unknown[] = [];
  const element = await routeElement(matchRoute(pathname));
  const result = await prerenderToNodeStream(
    <App pathname={pathname} data={data}>
      {element}
    </App>,
    {
      onError(error) {
        errors.push(error);
      },
    },
  );
  if (result.postponed) throw new Error(`Prerender postponed for ${pathname}`);
  const html = await streamToString(result.prelude);
  if (errors.length) throw errors[0];
  return html;
}

export { getStaticRoutes, loadStaticData, matchRoute };
