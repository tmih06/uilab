import { Badge, DocsPage } from "@/components/site/docs-page";
import { framesBySlugCount } from "@/boards/index";
import { boards } from "@/lib/boards";
import { JsonLd, pageSchemaNodes } from "@/lib/seo";

const description =
  "Full-screen design boards: composited registry components arranged on an infinite OpenPencil canvas.";

const structured = pageSchemaNodes({
  path: "/boards",
  type: "CollectionPage",
  name: "Boards",
  description,
  breadcrumbs: [
    { name: "Home", path: "/" },
    { name: "Boards", path: "/boards" },
  ],
});

export function BoardsIndexPage() {
  return (
    <>
      <JsonLd data={structured} />
      <DocsPage
        eyebrow="Lab"
        title="Boards"
        description={description}
        breadcrumbs={[
          { href: "/", name: "Home" },
          { href: "/boards", name: "Boards" },
        ]}
        meta={<Badge>{boards.length} boards</Badge>}
        next={{ href: "/components", name: "Components" }}
      >
        <ul className="grid gap-2 sm:grid-cols-2">
          {boards.map((board) => (
            <li key={board.slug}>
              <a
                href={`/boards/${board.slug}`}
                className="group flex h-full flex-col gap-1.5 rounded-2xl bg-surface-inset p-4 transition-colors hover:bg-surface-hover"
              >
                <span className="text-[0.9375rem] font-medium group-hover:underline">
                  {board.name}
                </span>
                <span className="text-xs text-pretty text-muted-foreground">
                  {board.description}
                </span>
                <span className="mt-auto pt-2 font-mono text-[10px] text-muted-foreground/75 tabular-nums">
                  {framesBySlugCount(board.slug)} frames · /boards/{board.slug}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </DocsPage>
    </>
  );
}
