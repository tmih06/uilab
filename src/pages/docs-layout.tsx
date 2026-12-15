import { SidebarNav } from "@/components/site/sidebar-nav";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { usePathname } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function DocsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Component pages give the whole first screen to the playground; their
  // components list lives in the second section instead (see the detail page).
  const isComponentPage = /^\/components\/[\w-]+$/.test(pathname);

  return (
    <>
      <SiteHeader />
      <div
        className={cn(
          "mx-auto flex w-full flex-1",
          isComponentPage ? "max-w-none px-2 sm:px-2.5" : "max-w-[90rem] px-4 sm:px-6",
        )}
      >
        {!isComponentPage && (
          <aside className="hidden w-60 shrink-0 lg:block">
            <div className="sticky top-14 h-[calc(100dvh-3.5rem)] overflow-y-auto py-8 pr-1.5">
              <SidebarNav />
            </div>
          </aside>
        )}
        <main
          id="content"
          className={cn(
            "min-w-0 flex-1",
            isComponentPage ? "pt-4 pb-16" : "py-10 lg:pl-12 xl:pl-14",
          )}
        >
          {children}
        </main>
      </div>
      <SiteFooter />
    </>
  );
}
