import { useState, useSyncExternalStore } from "react";
import { SidebarNav } from "@/components/site/sidebar-nav";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { shellFrame } from "@/components/ui/surface";
import { DocsChromeContext } from "@/lib/docs-chrome";
import { usePathname } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const SIDEBAR_KEY = "uilab:component-sidebar";

function stored(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function store(storage: Storage, key: string, value: string) {
  try {
    storage.setItem(key, value);
  } catch {
    // Blocked storage keeps the preference for this session only.
  }
}

/** The preference is read once after hydration; toggles hold their own state. */
const neverSubscribe = () => () => {};
const readSidebarStored = () => stored(window.localStorage, SIDEBAR_KEY);

export function DocsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isComponentPage = /^\/components\/[\w-]+$/.test(pathname);
  // The server snapshot carries no preference, so the first client render
  // matches SSR (collapsed on component pages, normal elsewhere); the
  // stored preference takes over right after hydration.
  const storedSidebar = useSyncExternalStore(
    neverSubscribe,
    readSidebarStored,
    () => null,
  );
  const [sidebarOverride, setSidebarOverride] = useState<boolean | null>(null);
  const sidebarOpen =
    sidebarOverride ?? (isComponentPage ? storedSidebar === "open" : true);

  const toggleSidebar = () => {
    const next = !sidebarOpen;
    store(window.localStorage, SIDEBAR_KEY, next ? "open" : "closed");
    setSidebarOverride(next);
  };

  return (
    <DocsChromeContext.Provider value={{ sidebarOpen, toggleSidebar }}>
      <SiteHeader />
      <div className="mx-auto flex w-full max-w-[90rem] flex-1 px-4 sm:px-6">
        {isComponentPage ? (
          sidebarOpen && (
            <>
              <button
                type="button"
                aria-label="Close sidebar"
                onClick={() => setSidebarOverride(false)}
                className="fixed inset-0 z-30 hidden bg-black/30 lg:block"
              />
              <aside className="fixed top-14 bottom-0 left-0 z-40 hidden w-60 p-2 lg:block">
                <div className={cn(shellFrame, "h-full overflow-y-auto")}>
                  <div className="px-2 py-3">
                    <SidebarNav />
                  </div>
                </div>
              </aside>
            </>
          )
        ) : (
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
    </DocsChromeContext.Provider>
  );
}
