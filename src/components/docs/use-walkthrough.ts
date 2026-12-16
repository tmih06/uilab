import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { playWalkthrough, sleep } from "@/lib/walkthrough/player";
import type { PlaybackKeystroke } from "@/lib/walkthrough/player";
import type { Keystroke } from "@/components/ui/keystroke-tracker";
import { walkthroughs } from "@/lib/walkthrough/scripts";

/** Whether the person, or the preview's Motion switch, asked for less movement. */
export function wantsReducedMotion(el: Element | null) {
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !!el?.closest('[data-motion="reduced"]')
  );
}

/** Resolves once nothing in `root` has changed for `quiet` ms, or at `cap`. */
function settled(
  root: HTMLElement,
  signal: AbortSignal,
  { quiet = 1800, floor = 2400, cap = 16_000 } = {},
) {
  return new Promise<void>((resolve) => {
    let timer = 0;
    const started = performance.now();
    const finish = () => {
      observer.disconnect();
      clearTimeout(timer);
      clearTimeout(limit);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const arm = () => {
      clearTimeout(timer);
      const wait = Math.max(quiet, floor - (performance.now() - started));
      timer = window.setTimeout(finish, wait);
    };
    // A hidden form control restyling itself is not the demo doing something.
    const observer = new MutationObserver((records) => {
      if (
        records.some(
          (r) => !(r.attributeName === "style" && r.target.nodeName === "INPUT"),
        )
      ) {
        arm();
      }
    });
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    const limit = window.setTimeout(finish, cap);
    signal.addEventListener("abort", finish);
    arm();
  });
}

/** Waits for the lazy demo to put something on screen, then lets it settle. */
async function demoReady(root: HTMLElement, signal: AbortSignal) {
  // A placeholder stands in until the lazy chunk arrives.
  const waiting = () =>
    !root.firstElementChild || root.querySelector("[data-picture], [data-fallback]");
  for (let i = 0; i < 100 && waiting() && !signal.aborted; i++) {
    await sleep(50, signal);
  }
  await sleep(350, signal);
}

type Options = {
  slug: string;
  /** A variant can have a script of its own, as `slug:Variant`. */
  variant?: string;
  /** The element the demo renders in. */
  stage: RefObject<HTMLElement | null>;
  /** Puts the demo back as it started. Called with the walkthrough on or off. */
  remount: () => void;
  /** Set for the small card on the home page: no popups, the cursor stays inside it. */
  cursorHost?: RefObject<HTMLElement | null>;
};

/**
 * A walkthrough of one demo. `autoplay` goes to the demo so scripted demos run
 * their own sequence; the slug's steps, if any, drive the rest with a cursor.
 * `playing` ends by itself once the demo has stopped moving.
 */
export function useWalkthrough({ slug, variant, stage, remount, cursorHost }: Options) {
  const [autoplay, setAutoplay] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [session, setSession] = useState(0);
  const [keystrokes, setKeystrokes] = useState<ReadonlyArray<Keystroke>>([]);
  const keystrokeId = useRef(0);
  const cancel = useRef<(() => void) | null>(null);
  const recordKeystroke = useCallback((stroke: PlaybackKeystroke) => {
    const id = `walkthrough-key-${++keystrokeId.current}`;
    setKeystrokes((current) => [...current, { ...stroke, id }].slice(-4));
  }, []);

  useEffect(() => {
    const root = stage.current;
    if (!playing || !root) {
      return;
    }
    const control = new AbortController();
    let player: { stop: () => void } | undefined;
    const reduced = wantsReducedMotion(root);

    void (async () => {
      await demoReady(root, control.signal);
      if (control.signal.aborted) {
        return;
      }
      const steps = walkthroughs[`${slug}:${variant}`] ?? walkthroughs[slug] ?? [];
      const startPlayer = (script: ReadonlyArray<(typeof steps)[number]>) =>
        new Promise<void>((resolve) => {
          player = playWalkthrough({
            root,
            steps: script,
            card: !!cursorHost,
            reduced,
            keyboardNavigation: true,
            onKeystroke: recordKeystroke,
            // A keyboard-only pass has no ghost cursor: focus and the key trail are the show.
            cursor:
              script.length === 0
                ? null
                : cursorHost
                  ? cursorHost.current
                    ? { host: cursorHost.current, layer: "inline" }
                    : null
                  : { host: document.body, layer: "top" },
            onDone: resolve,
          });
        });
      if (steps.length > 0) {
        // The script is the show; the player adds its keyboard-only pass.
        await startPlayer(steps);
        await settled(root, control.signal, { quiet: 700, floor: 700, cap: 1600 });
      } else {
        // A self-playing demo runs first; once it settles, the same keyboard
        // navigation pass every scripted walkthrough gets plays here too.
        await settled(root, control.signal);
        if (!control.signal.aborted) {
          await startPlayer([]);
          await settled(root, control.signal, { quiet: 350, floor: 350, cap: 900 });
        }
      }
      if (!control.signal.aborted) {
        setKeystrokes([]);
        setPlaying(false);
      }
    })();

    cancel.current = () => {
      control.abort();
      player?.stop();
    };
    return () => {
      cancel.current?.();
      cancel.current = null;
    };
  }, [playing, session, slug, variant, stage, cursorHost, recordKeystroke]);

  const play = useCallback(() => {
    cancel.current?.();
    setKeystrokes([]);
    setAutoplay(true);
    setPlaying(true);
    setSession((n) => n + 1);
    remount();
  }, [remount]);

  /** Back to the static start. */
  const stop = useCallback(() => {
    cancel.current?.();
    setKeystrokes([]);
    setAutoplay(false);
    setPlaying(false);
    remount();
  }, [remount]);

  /** Starts a run on a demo that is mounting with `autoplay` on anyway. */
  const begin = useCallback(() => {
    cancel.current?.();
    setKeystrokes([]);
    setAutoplay(true);
    setPlaying(true);
    setSession((n) => n + 1);
  }, []);

  /** Ends a run without remounting, for a remount the caller already does. */
  const forget = useCallback(() => {
    cancel.current?.();
    setKeystrokes([]);
    setAutoplay(false);
    setPlaying(false);
  }, []);

  return { autoplay, playing, keystrokes, play, stop, begin, forget };
}
