import { catalog, getEntry, isScreen } from "@/lib/catalog";
import type { CatalogEntry } from "@/lib/catalog";
import {
  componentCatalogDescription,
  componentTitle,
  installationDescription,
  pageMetadata,
} from "@/lib/seo";
import type { PageMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

type RouteBase = {
  path: string;
  metadata: PageMetadata;
};

/** Catalog-backed routes always carry their slug; the static ones never do. */
export type AppRoute =
  | (RouteBase & { kind: "home" | "components" | "installation" | "about" | "not-found" })
  | (RouteBase & { kind: "component" | "screen"; slug: string });

const componentDescription = (entry: CatalogEntry) =>
  entry.description.length < 110
    ? `${entry.description} Free and open source, installs with the shadcn CLI.`
    : entry.description;

function componentRoute(entry: CatalogEntry): AppRoute {
  const { slug } = entry;
  return {
    kind: "component",
    path: `/components/${slug}`,
    slug,
    metadata: pageMetadata({
      title: componentTitle(entry),
      description: componentDescription(entry),
      path: `/components/${slug}`,
      image: `/components/${slug}/opengraph-image.png`,
      imageAlt: `${entry.name} component preview card`,
    }),
  };
}

function screenRoute(entry: CatalogEntry): AppRoute {
  const { slug } = entry;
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
      imageAlt: `${entry.name} screen preview card`,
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
    description: componentCatalogDescription(catalog.length),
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
    description: installationDescription,
    path: "/docs/installation",
    image: "/docs/installation/opengraph-image.png",
    imageAlt: "Installation",
  }),
};

const aboutRoute: AppRoute = {
  kind: "about",
  path: "/about",
  metadata: pageMetadata({
    title: "About",
    description: `Thanh Minh maintains uilab, a free open-source React component library for AI chat and agent interfaces, forked from TUFFUI.`,
    path: "/about",
    image: "/about/opengraph-image.png",
    imageAlt: "About uilab",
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

export function getStaticRoutes(): Array<AppRoute> {
  return [
    homeRoute,
    componentsRoute,
    installationRoute,
    aboutRoute,
    ...catalog.map((entry) => componentRoute(entry)),
    ...catalog.filter(isScreen).map((entry) => screenRoute(entry)),
    notFoundRoute,
  ];
}

export function matchRoute(pathname: string): AppRoute {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === homeRoute.path) {
    return homeRoute;
  }
  if (path === componentsRoute.path) {
    return componentsRoute;
  }
  if (path === installationRoute.path) {
    return installationRoute;
  }
  if (path === aboutRoute.path) {
    return aboutRoute;
  }

  const component = path.match(/^\/components\/([\w-]+)$/);
  if (component) {
    const entry = getEntry(component[1]);
    if (entry) {
      return componentRoute(entry);
    }
  }

  const screen = path.match(/^\/screens\/([\w-]+)$/);
  if (screen) {
    const entry = getEntry(screen[1]);
    if (entry && isScreen(entry)) {
      return screenRoute(entry);
    }
  }

  return notFoundRoute;
}

export async function routeElement(route: AppRoute) {
  switch (route.kind) {
    case "home": {
      const { HomePage } = await import("@/src/pages/home");
      return <HomePage />;
    }
    case "components": {
      const [{ DocsLayout }, { ComponentsIndexPage }] = await Promise.all([
        import("@/src/pages/docs-layout"),
        import("@/src/pages/components-index"),
      ]);
      return (
        <DocsLayout>
          <ComponentsIndexPage />
        </DocsLayout>
      );
    }
    case "installation": {
      const [{ DocsLayout }, { InstallationPage }] = await Promise.all([
        import("@/src/pages/docs-layout"),
        import("@/src/pages/installation"),
      ]);
      return (
        <DocsLayout>
          <InstallationPage />
        </DocsLayout>
      );
    }
    case "about": {
      const { AboutPage } = await import("@/src/pages/about");
      return <AboutPage />;
    }
    case "component": {
      const [{ DocsLayout }, { ComponentDetailPage }] = await Promise.all([
        import("@/src/pages/docs-layout"),
        import("@/src/pages/component-detail"),
      ]);
      return (
        <DocsLayout>
          <ComponentDetailPage slug={route.slug} />
        </DocsLayout>
      );
    }
    case "screen": {
      const { ScreenPage } = await import("@/src/pages/screen");
      return <ScreenPage slug={route.slug} />;
    }
    case "not-found": {
      const { NotFoundPage } = await import("@/src/pages/not-found");
      return <NotFoundPage />;
    }
  }
}
