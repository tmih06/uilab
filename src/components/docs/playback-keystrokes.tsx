import { KeystrokeTrail } from "@/components/ui/keystroke-tracker";
import type { Keystroke } from "@/components/ui/keystroke-tracker";
import { floating } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** The keys a walkthrough is pressing, pinned inside the stage it is driving. */
export function PlaybackKeystrokes({
  keystrokes,
  className,
}: {
  keystrokes: ReadonlyArray<Keystroke>;
  className?: string;
}) {
  if (keystrokes.length === 0) {
    return null;
  }
  return (
    <div
      data-playback-keystrokes=""
      aria-hidden="true"
      dir="ltr"
      className={cn(
        "pointer-events-none absolute end-2 bottom-2 z-40 rounded-full p-1 transition-opacity duration-150 ease-ui-out starting:opacity-0",
        floating,
        className,
      )}
    >
      <KeystrokeTrail keystrokes={keystrokes.slice(-3)} size="sm" />
    </div>
  );
}
