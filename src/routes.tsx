import { boards, getBoardMeta } from "@/lib/boards";
import type { BoardMeta } from "@/lib/boards";
import { catalog, getEntry } from "@/lib/catalog";
import type { CatalogEntry } from "@/lib/catalog";
import {
  aboutDescription,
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
  | (RouteBase & {
      kind: "home" | "components" | "installation" | "about" | "boards" | "not-found";
    })
  | (RouteBase & { kind: "component"; slug: string })
  | (RouteBase & { kind: "board"; slug: string });

function componentRoute(entry: CatalogEntry): AppRoute {
  const { slug } = entry;
  return {
    kind: "component",
    path: `/components/${slug}`,
    slug,
    metadata: pageMetadata({
      title: componentTitle(entry),
      description: entry.description,
      path: `/components/${slug}`,
      image: `/components/${slug}/opengraph-image.png`,
      imageAlt: `${entry.name} component preview card`,
    }),
  };
}

function boardRoute(meta: BoardMeta): AppRoute {
  const { slug } = meta;
  return {
    kind: "board",
    path: `/boards/${slug}`,
    slug,
    metadata: pageMetadata({
      title: `${meta.name} — Board`,
      description: meta.description,
      path: `/boards/${slug}`,
      imageAlt: `${meta.name} board`,
    }),
  };
}

const boardsRoute: AppRoute = {
  kind: "boards",
  path: "/boards",
  metadata: pageMetadata({
    title: "Boards",
    description:
      "Full-screen design boards: composited registry components arranged on an infinite OpenPencil canvas.",
    path: "/boards",
    imageAlt: "All boards",
  }),
};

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
    title: "Components",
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
    description: aboutDescription,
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
    boardsRoute,
    ...boards.map((meta) => boardRoute(meta)),
    ...catalog.map((entry) => componentRoute(entry)),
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

  if (path === boardsRoute.path) {
    return boardsRoute;
  }

  const board = path.match(/^\/boards\/([\w-]+)$/);
  if (board) {
    const meta = getBoardMeta(board[1]);
    if (meta) {
      return boardRoute(meta);
    }
  }

  const component = path.match(/^\/components\/([\w-]+)$/);
  if (component) {
    const entry = getEntry(component[1]);
    if (entry) {
      return componentRoute(entry);
    }
  }

  return notFoundRoute;
}

export async function routeElement(route: AppRoute) {
  switch (route.kind) {
    case "home": {
      const { HomePage } = await import("@/pages/home");
      return <HomePage />;
    }
    case "components": {
      const [{ DocsLayout }, { ComponentsIndexPage }] = await Promise.all([
        import("@/pages/docs-layout"),
        import("@/pages/components-index"),
      ]);
      return (
        <DocsLayout>
          <ComponentsIndexPage />
        </DocsLayout>
      );
    }
    case "installation": {
      const [{ DocsLayout }, { InstallationPage }] = await Promise.all([
        import("@/pages/docs-layout"),
        import("@/pages/installation"),
      ]);
      return (
        <DocsLayout>
          <InstallationPage />
        </DocsLayout>
      );
    }
    case "about": {
      const { AboutPage } = await import("@/pages/about");
      return <AboutPage />;
    }
    case "boards": {
      const [{ DocsLayout }, { BoardsIndexPage }] = await Promise.all([
        import("@/pages/docs-layout"),
        import("@/pages/boards-index"),
      ]);
      return (
        <DocsLayout>
          <BoardsIndexPage />
        </DocsLayout>
      );
    }
    case "board": {
      const { BoardPage } = await import("@/pages/board");
      return <BoardPage slug={route.slug} />;
    }
    case "component": {
      const [{ DocsLayout }, { ComponentDetailPage }] = await Promise.all([
        import("@/pages/docs-layout"),
        import("@/pages/component-detail"),
      ]);
      return (
        <DocsLayout>
          <ComponentDetailPage slug={route.slug} />
        </DocsLayout>
      );
    }
    case "not-found": {
      const { NotFoundPage } = await import("@/pages/not-found");
      return <NotFoundPage />;
    }
  }
}
