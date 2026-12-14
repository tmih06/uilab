import { lazy, Suspense } from "react";
import type { ComponentType } from "react";

export type PreloadableComponent<Props extends object> = ComponentType<Props> & {
  preload: () => Promise<{ default: ComponentType<Props> }>;
  lazyComponent: ComponentType<Props>;
};

/** React.lazy with next/dynamic's null loading fallback. */
export function lazyNull<Props extends object>(
  load: () => Promise<{ default: ComponentType<Props> }>,
): PreloadableComponent<Props> {
  let promise: ReturnType<typeof load> | undefined;
  const loadComponent = () => (promise ??= load());
  const Component = lazy(loadComponent);
  return Object.assign(
    function LazyNull(props: Props) {
      return (
        <Suspense fallback={null}>
          <Component {...props} />
        </Suspense>
      );
    },
    { preload: loadComponent, lazyComponent: Component },
  );
}
