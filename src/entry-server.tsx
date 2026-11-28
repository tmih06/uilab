import { prerenderToNodeStream } from "react-dom/static.node";
import { Demo, loadDemo } from "@/components/docs/demo";
import { App } from "@/src/app";
import { getStaticRoutes, matchRoute, routeElement } from "@/src/routes";
import { loadStaticData } from "@/src/server-data";
import type { StaticData } from "@/src/static-data";

/** Node streams deliver Buffers; ArrayBuffer.isView accepts those and Uint8Array
 * chunks alike without instanceof. */
function isBinaryChunk(chunk: unknown): chunk is ArrayBufferView {
  return ArrayBuffer.isView(chunk);
}

async function streamToString(stream: NodeJS.ReadableStream) {
  const decoder = new TextDecoder();
  let html = "";
  for await (const chunk of stream) {
    if (!isBinaryChunk(chunk)) {
      throw new TypeError("Prerender stream emitted a non-binary chunk");
    }
    html += decoder.decode(chunk, { stream: true });
  }
  return html + decoder.decode();
}

/** Renders one route with native React; only browser hydration uses Redact. */
export async function renderApp(pathname: string, data: StaticData) {
  const errors: Array<unknown> = [];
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
  if (result.postponed) {
    throw new Error(`Prerender postponed for ${pathname}`);
  }
  const html = await streamToString(result.prelude);
  if (errors.length) {
    throw errors[0];
  }
  return html;
}

export async function renderDemoThumbnail(slug: string, variant: string) {
  const load = loadDemo(slug);
  if (!load) {
    throw new Error(`Unknown demo: ${slug}`);
  }
  await load;
  const errors: Array<unknown> = [];
  const result = await prerenderToNodeStream(
    <Demo slug={slug} variant={variant} autoplay={false} thumbnail />,
    {
      identifierPrefix: `thumb-${slug}-`,
      onError(error) {
        errors.push(error);
      },
    },
  );
  if (result.postponed) {
    throw new Error(`Prerender postponed for thumbnail ${slug}`);
  }
  if (errors.length) {
    throw errors[0];
  }
  const html = await streamToString(result.prelude);
  return html.replaceAll(/<!--[\s\S]*?-->/g, "");
}

export { getStaticRoutes, loadStaticData, matchRoute };
