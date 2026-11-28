import { lazy, Suspense } from "react";
import type { ComponentType } from "react";

/** React.lazy with next/dynamic's null loading fallback. */
export function lazyNull<Props extends object>(
  load: () => Promise<{ default: ComponentType<Props> }>,
): ComponentType<Props> {
  const Component = lazy(load);
  return function LazyNull(props: Props) {
    return (
      <Suspense fallback={null}>
        <Component {...props} />
      </Suspense>
    );
  };
}
