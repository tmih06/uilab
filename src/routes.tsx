import { catalog, getEntry, isScreen } from "@/lib/catalog";
import { componentTitle, pageMetadata, type PageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site";
import { ComponentDetailPage } from "@/src/pages/component-detail";
import { ComponentsIndexPage } from "@/src/pages/components-index";
import { DocsLayout } from "@/src/pages/docs-layout";
import { HomePage } from "@/src/pages/home";
import { InstallationPage } from "@/src/pages/installation";
import { NotFoundPage } from "@/src/pages/not-found";
import { ScreenPage } from "@/src/pages/screen";

export type AppRoute = {
  kind: "home" | "components" | "installation" | "component" | "screen" | "not-found";
  path: string;
  slug?: string;
  metadata: PageMetadata;
};

const componentDescription = (slug: string) => {
  const entry = getEntry(slug)!;
  return entry.description.length < 110
    ? `${entry.description} Free and open source, installs with the shadcn CLI.`
    : entry.description;
};

function componentRoute(slug: string): AppRoute {
  const entry = getEntry(slug)!;
  return {
    kind: "component",
    path: `/components/${slug}`,
    slug,
    metadata: pageMetadata({
      title: componentTitle(entry),
      description: componentDescription(slug),
      path: `/components/${slug}`,
      image: `/components/${slug}/opengraph-image.png`,
      imageAlt: "Component preview card",
    }),
  };
}

function screenRoute(slug: string): AppRoute {
  const entry = getEntry(slug)!;
  return {
    kind: "screen",
    path: `/screens/${slug}`,
    slug,
    metadata: pageMetadata({
      title: `${entry.name} — full screen`,
      description: entry.description,
      // The docs page is the one to rank; this is its full-screen preview.
      path: `/components/${slug}`,
      image: `/screens/${slug}/opengraph-image.png`,
      imageAlt: "Screen preview card",
      noindex: true,
    }),
  };
}

const homeRoute: AppRoute = {
  kind: "home",
  path: "/",
  metadata: pageMetadata({
    description: siteConfig.description,
    path: "/",
    imageAlt: siteConfig.name,
  }),
};

const componentsRoute: AppRoute = {
  kind: "components",
  path: "/components",
  metadata: pageMetadata({
    title: "AI chat and agent UI components for React",
    description: `${catalog.length} free, open-source React components for AI chat and agent interfaces — chat, tool calls, approvals, charts, tables, traces and usage. Install with the shadcn CLI.`,
    path: "/components",
    image: "/components/opengraph-image.png",
    imageAlt: "All components",
  }),
};

const installationRoute: AppRoute = {
  kind: "installation",
  path: "/docs/installation",
  metadata: pageMetadata({
    title: "Installation",
    description: `Install ${siteConfig.name} components with the shadcn CLI: set up theme tokens, the cn helper and motion once, then add any component to your React or Next.js app.`,
    path: "/docs/installation",
    image: "/docs/installation/opengraph-image.png",
    imageAlt: "Installation",
  }),
};

const notFoundRoute: AppRoute = {
  kind: "not-found",
  path: "/404",
  metadata: {
    title: `Page not found — ${siteConfig.name}`,
    description: "The requested page could not be found.",
    image: "/opengraph-image.png",
    imageAlt: siteConfig.name,
    noindex: true,
  },
};

export function getStaticRoutes(): AppRoute[] {
  return [
    homeRoute,
    componentsRoute,
    installationRoute,
    ...catalog.map((entry) => componentRoute(entry.slug)),
    ...catalog.filter(isScreen).map((entry) => screenRoute(entry.slug)),
    notFoundRoute,
  ];
}

export function matchRoute(pathname: string): AppRoute {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === homeRoute.path) return homeRoute;
  if (path === componentsRoute.path) return componentsRoute;
  if (path === installationRoute.path) return installationRoute;

  const component = path.match(/^\/components\/([\w-]+)$/);
  if (component && getEntry(component[1])) return componentRoute(component[1]);

  const screen = path.match(/^\/screens\/([\w-]+)$/);
  if (screen) {
    const entry = getEntry(screen[1]);
    if (entry && isScreen(entry)) return screenRoute(screen[1]);
  }

  return notFoundRoute;
}

export function routeElement(route: AppRoute) {
  switch (route.kind) {
    case "home":
      return <HomePage />;
    case "components":
      return (
        <DocsLayout>
          <ComponentsIndexPage />
        </DocsLayout>
      );
    case "installation":
      return (
        <DocsLayout>
          <InstallationPage />
        </DocsLayout>
      );
    case "component":
      return (
        <DocsLayout>
          <ComponentDetailPage slug={route.slug!} />
        </DocsLayout>
      );
    case "screen":
      return <ScreenPage slug={route.slug!} />;
    case "not-found":
      return <NotFoundPage />;
  }
}
