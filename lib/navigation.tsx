import { createContext, useContext } from "react";
import type { AnchorHTMLAttributes, ReactNode } from "react";

const PathnameContext = createContext("/");

export function PathnameProvider({
  pathname,
  children,
}: {
  pathname: string;
  children: ReactNode;
}) {
  return <PathnameContext.Provider value={pathname}>{children}</PathnameContext.Provider>;
}

/** Current pathname, matching the small subset of next/navigation this site uses. */
export function usePathname() {
  return useContext(PathnameContext);
}

/** Static pages navigate with normal document loads, so every route gets fresh data. */
export function useRouter() {
  return {
    push(href: string) {
      window.location.assign(href);
    },
  };
}

export function Link({
  href,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  children: ReactNode;
}) {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
