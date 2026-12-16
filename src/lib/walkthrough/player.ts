import { comboFromKeyboardEvent } from "@/components/ui/keystroke-tracker";
import type { Keystroke } from "@/components/ui/keystroke-tracker";
import { isKeyOf } from "@/lib/component-utils";

/**
 * Plays a short scripted walkthrough against a live demo, the way a person
 * would use it: a ghost cursor moves to each control, then hovers, presses,
 * types or taps keys on it. Everything is dispatched as ordinary DOM events,
 * so the component under test needs no knowledge of it. Site code only.
 */

export type Target =
  | string
  | {
      /** CSS selector. */
      sel: string;
      /** Keeps the matches whose text or accessible label contains this. */
      text?: string;
      /** Which match, after filtering. Default: the first. */
      nth?: number;
    };

type Base = {
  /** Opens something in the browser's top layer: left out of the small card. */
  popup?: boolean;
  /** Scrolls the page itself to something: left out of the small card. */
  page?: boolean;
  /** Pause after this step, in ms. */
  after?: number;
};

export type PlaybackKeystroke = Omit<Keystroke, "id">;

export type Step =
  | ({ wait: number } & Base)
  | ({ hover: Target } & Base)
  | ({ click: Target } & Base)
  | ({ context: Target } & Base)
  | ({ type: Target; text: string } & Base)
  | ({ key: string; target?: Target } & Base)
  | ({ scroll: Target; by: number } & Base)
  | ({ run: (root: HTMLElement) => void } & Base);

export type PlayerOptions = {
  /** The demo's own element. Targets are looked up inside it. */
  root: HTMLElement;
  steps: ReadonlyArray<Step>;
  /** Where the ghost cursor goes. `top` sits in the top layer, above popups. */
  cursor: { host: HTMLElement; layer: "inline" | "top" } | null;
  /** The small card: no popups, no document-wide lookups. */
  card: boolean;
  /** Moves without easing, for reduced motion. */
  reduced: boolean;
  /** Finishes with a short keyboard-only focus navigation pass. */
  keyboardNavigation?: boolean;
  /** Reports each synthesized key so the caller can show what was pressed. */
  onKeystroke?: (keystroke: PlaybackKeystroke) => void;
  onDone: () => void;
};

export const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const id = setTimeout(done, ms);
    function done() {
      clearTimeout(id);
      signal.removeEventListener("abort", done);
      resolve();
    }
    signal.addEventListener("abort", done);
  });

function find(root: HTMLElement, target: Target, card: boolean) {
  const { sel, text, nth = 0 } = typeof target === "string" ? { sel: target } : target;
  const scopes: Array<ParentNode> = card ? [root] : [root, document];
  for (const scope of scopes) {
    let found = Array.from(scope.querySelectorAll<HTMLElement>(sel));
    if (text) {
      found = found.filter((el) =>
        `${el.textContent ?? ""} ${el.getAttribute("aria-label") ?? ""}`.includes(text),
      );
    }
    // Skips what is not shown, such as the closed copy of a popup.
    found = found.filter((el) => el.getClientRects().length > 0);
    if (found[nth]) {
      return found[nth];
    }
  }
  return null;
}

async function waitFor(
  root: HTMLElement,
  target: Target,
  card: boolean,
  signal: AbortSignal,
) {
  for (let i = 0; i < 12 && !signal.aborted; i++) {
    const el = find(root, target, card);
    if (el) {
      return el;
    }
    await sleep(100, signal);
  }
  return null;
}

// When a person last scrolled or typed, to tell the page moving by itself from theirs.
let lastInput = 0;
if (typeof window !== "undefined") {
  for (const type of ["wheel", "touchmove", "keydown", "pointerdown"]) {
    window.addEventListener(
      type,
      (event) => {
        if (event.isTrusted) {
          lastInput = performance.now();
        }
      },
      { capture: true, passive: true },
    );
  }
}

const isElement = (node: EventTarget | null): node is Element =>
  !!node && "nodeType" in node && node.nodeType === Node.ELEMENT_NODE;

/** A link the script taps must not take the page away. */
const keepPage = (event: Event) => {
  const { target } = event;
  if (!event.isTrusted && isElement(target) && target.closest("a[href]")) {
    event.preventDefault();
  }
};

/** Copying is a real side effect too: a walkthrough may point at the control, not use it. */
const copyControl = (el: Element) => {
  const control = el.closest<HTMLElement>('button, [role="button"]');
  const label = `${control?.textContent ?? ""} ${control?.getAttribute("aria-label") ?? ""}`;
  return /\bcopy\b/i.test(label);
};

/** A dialog or popup is open somewhere on the page. */
const openElsewhere = () => !!document.querySelector(":modal, [popover]:popover-open");

const FOCUSABLE_SELECTOR = [
  "button:not([disabled])",
  "[href]",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
  '[role="tab"]',
  '[role="radio"]',
  '[role="slider"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="option"]',
  '[role="menuitem"]',
  '[role="menuitemradio"]',
  '[role="menuitemcheckbox"]',
].join(",");

const keyAliases = {
  " ": " ",
  space: " ",
  spacebar: " ",
  esc: "Escape",
  escape: "Escape",
  enter: "Enter",
  return: "Enter",
  tab: "Tab",
  backspace: "Backspace",
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  arrowup: "ArrowUp",
  arrowdown: "ArrowDown",
  arrowleft: "ArrowLeft",
  arrowright: "ArrowRight",
  shift: "Shift",
  ctrl: "Control",
  control: "Control",
  alt: "Alt",
  option: "Alt",
  meta: "Meta",
  cmd: "Meta",
  command: "Meta",
} satisfies Record<string, string>;

function keyCode(key: string) {
  if (key === " ") {
    return "Space";
  }
  if (/^[a-z]$/i.test(key)) {
    return `Key${key.toUpperCase()}`;
  }
  if (/^\d$/.test(key)) {
    return `Digit${key}`;
  }
  return key;
}

/** Parses `Shift+K`-style script keys into a KeyboardEvent init. */
function parseKeySpec(spec: string) {
  if (spec === " ") {
    return {
      key: " ",
      code: "Space",
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
    };
  }
  const parts = spec
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean);
  const primary = parts.pop() ?? spec;
  const modifiers = new Set(parts.map((part) => part.toLowerCase()));
  const alias = primary.toLowerCase();
  const key = isKeyOf(alias, keyAliases) ? keyAliases[alias] : primary;
  return {
    key,
    code: keyCode(key),
    ctrlKey: modifiers.has("ctrl") || modifiers.has("control") || modifiers.has("mod"),
    metaKey: modifiers.has("meta") || modifiers.has("cmd") || modifiers.has("command"),
    altKey: modifiers.has("alt") || modifiers.has("option"),
    shiftKey: modifiers.has("shift"),
  };
}

const focusableControl = (el: Element) => el.closest<HTMLElement>(FOCUSABLE_SELECTOR);

const compositeControl = (el: HTMLElement) => {
  const role = el.getAttribute("role");
  return (
    role === "tab" ||
    role === "radio" ||
    role === "slider" ||
    role === "option" ||
    role === "menuitem" ||
    role === "menuitemradio" ||
    role === "menuitemcheckbox" ||
    role === "treeitem" ||
    role === "gridcell"
  );
};

const verticalComposite = (el: HTMLElement) => {
  const role = el.getAttribute("role");
  return (
    role === "option" ||
    role === "menuitem" ||
    role === "menuitemradio" ||
    role === "menuitemcheckbox" ||
    role === "treeitem" ||
    role === "gridcell"
  );
};

const compositeGroup = (el: HTMLElement) => {
  const role = el.getAttribute("role");
  if (role === "radio") {
    return el.closest('[role="radiogroup"]');
  }
  if (role === "tab") {
    return el.closest('[role="tablist"]');
  }
  if (role === "option") {
    return el.closest('[role="listbox"]');
  }
  if (role === "menuitem" || role === "menuitemradio" || role === "menuitemcheckbox") {
    return el.closest('[role="menu"]');
  }
  if (role === "treeitem") {
    return el.closest('[role="tree"]');
  }
  if (role === "gridcell") {
    return el.closest('[role="row"]');
  }
  return null;
};

/** The roving item an arrow key would move to, used only where inert cards cannot focus it. */
const conceptualCompositeMove = (el: HTMLElement, keyName: string) => {
  const role = el.getAttribute("role");
  const group = compositeGroup(el);
  if (!role || !group) {
    return el;
  }
  const peers = Array.from(
    group.querySelectorAll<HTMLElement>(`[role="${role}"]`),
  ).filter(
    (item) =>
      item.getClientRects().length > 0 && item.getAttribute("aria-disabled") !== "true",
  );
  const index = peers.indexOf(el);
  if (index < 0 || peers.length < 2) {
    return el;
  }
  const horizontal = keyName === "ArrowRight" || keyName === "ArrowLeft";
  const forward = keyName === "ArrowDown" || keyName === "ArrowRight";
  const rtl = horizontal && !!el.closest('[dir="rtl"]');
  const delta = forward !== rtl ? 1 : -1;
  return peers[(index + delta + peers.length) % peers.length];
};

const isHTMLElement = (el: Element | null): el is HTMLElement =>
  !!el && "focus" in el && "blur" in el && "tabIndex" in el;

const activeHTMLElement = () => {
  const active = document.activeElement;
  return isHTMLElement(active) ? active : null;
};

type Point = { x: number; y: number };

function centre(el: HTMLElement): Point {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 24) };
}

function fire(
  el: Element,
  type: string,
  at: Point,
  buttons = 0,
  bubbles = true,
  button = 0,
) {
  const init = {
    bubbles,
    cancelable: true,
    composed: true,
    view: window,
    clientX: at.x,
    clientY: at.y,
    button,
    buttons,
    detail: type === "click" ? 1 : 0,
  };
  const pointer = type.startsWith("pointer");
  const event = pointer
    ? new PointerEvent(type, {
        ...init,
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
      })
    : new MouseEvent(type, init);
  return el.dispatchEvent(event);
}

/** Makes a ghost cursor element; the caller positions it. */
function makeCursor(layer: "inline" | "top") {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.dataset.walkthroughCursor = "";
  if (layer === "top") {
    el.popover = "manual";
  }
  el.innerHTML =
    '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 3l14 7.5-6 1.8-2.6 6z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  return el;
}

export function playWalkthrough({
  root,
  steps,
  cursor: cursorOption,
  card,
  reduced,
  keyboardNavigation = true,
  onKeystroke,
  onDone,
}: PlayerOptions) {
  const control = new AbortController();
  const { signal } = control;
  const initialActive = activeHTMLElement();
  let cursor: HTMLElement | null = null;
  let position: Point | null = null;
  let hovered: Element | null = null;
  let keyboardFocused: HTMLElement | null = null;

  const clearKeyboardFocus = () => {
    keyboardFocused?.removeAttribute("data-walkthrough-focus");
    keyboardFocused = null;
  };

  const markKeyboardFocus = (el: Element) => {
    clearKeyboardFocus();
    keyboardFocused = focusableControl(el);
    keyboardFocused?.setAttribute("data-walkthrough-focus", "");
  };

  const focusKeyboard = (el: HTMLElement) => {
    el.focus({ preventScroll: true });
    markKeyboardFocus(el);
  };

  const placeCursor = (to: Point, moving: boolean) => {
    position = to;
    if (!cursor || !cursorOption) {
      return;
    }
    if (cursorOption.layer === "inline") {
      const host = cursorOption.host.getBoundingClientRect();
      const scale = host.width / (cursorOption.host.offsetWidth || host.width) || 1;
      cursor.style.transform = `translate(${(to.x - host.left) / scale}px, ${(to.y - host.top) / scale}px) scale(${1 / scale})`;
    } else {
      cursor.style.transform = `translate(${to.x}px, ${to.y}px)`;
    }
    cursor.style.opacity = "1";
    cursor.style.transitionDuration = moving && !reduced ? "520ms" : "0ms";
  };

  const moveTo = async (el: HTMLElement) => {
    const to = centre(el);
    const far = position ? Math.hypot(to.x - position.x, to.y - position.y) : 0;
    placeCursor(to, true);
    await sleep(reduced ? 80 : Math.min(520, 180 + far * 1.2), signal);
  };

  const hover = (el: Element, at: Point) => {
    if (hovered && hovered !== el && !hovered.contains(el)) {
      fire(hovered, "pointermove", at);
      fire(hovered, "pointerout", at);
      fire(hovered, "mouseout", at);
      fire(hovered, "pointerleave", at, 0, false);
      fire(hovered, "mouseleave", at, 0, false);
    }
    if (hovered !== el) {
      fire(el, "pointerover", at);
      fire(el, "mouseover", at);
      fire(el, "pointerenter", at, 0, false);
      fire(el, "mouseenter", at, 0, false);
    }
    fire(el, "pointermove", at);
    fire(el, "mousemove", at);
    hovered = el;
  };

  const press = async (el: HTMLElement) => {
    const at = centre(el);
    hover(el, at);
    cursor?.setAttribute("data-pressed", "");
    el.setAttribute("data-walkthrough-press", "");
    fire(el, "pointerdown", at, 1);
    fire(el, "mousedown", at, 1);
    clearKeyboardFocus();
    const focusable = focusableControl(el);
    focusable?.focus({ preventScroll: true });
    await sleep(110, signal);
    fire(el, "pointerup", at);
    fire(el, "mouseup", at);
    // Releasing the press is harmless, but a cancelled walkthrough must not activate it.
    if (!signal.aborted && !copyControl(el)) {
      fire(el, "click", at);
    }
    cursor?.removeAttribute("data-pressed");
    el.removeAttribute("data-walkthrough-press");
  };

  const inPlaybackScope = (el: HTMLElement) => {
    if (root.contains(el)) {
      return true;
    }
    const popup = el.closest<HTMLElement>(":modal, [popover]");
    // A quick-view modal contains the demo but is not part of it; component
    // popups are the only top-layer elements the keyboard pass may enter.
    return !!popup && !popup.contains(root);
  };

  const key = (name: string, target: HTMLElement | null, mark = true) => {
    const el = target ?? document.activeElement ?? root;
    const init = {
      ...parseKeySpec(name),
      bubbles: true,
      cancelable: true,
      composed: true,
    };
    const down = new KeyboardEvent("keydown", init);
    const proceed = el.dispatchEvent(down);
    if (mark) {
      const active = activeHTMLElement();
      markKeyboardFocus(active && inPlaybackScope(active) ? active : el);
    }
    onKeystroke?.({
      keys: comboFromKeyboardEvent(down),
      key: down.key,
      code: down.code,
      repeat: down.repeat,
      at: down.timeStamp,
    });
    if (proceed) {
      if ((down.key === "Enter" || down.key === " ") && el.matches("button, a[href]")) {
        // No `detail`: how a click from the keyboard arrives.
        el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      } else if (down.key === "Enter" && el.matches("input")) {
        el.closest("form")?.requestSubmit();
      }
    }
    el.dispatchEvent(new KeyboardEvent("keyup", init));
    return proceed;
  };

  const keyboardTarget = (fallback: HTMLElement) => {
    const active = activeHTMLElement();
    return active && inPlaybackScope(active) ? active : fallback;
  };

  const navigationFocusables = () => {
    const scopes: Array<ParentNode> = [root];
    if (!card) {
      for (const popup of document.querySelectorAll<HTMLElement>(
        ":modal, [popover]:popover-open",
      )) {
        if (!root.contains(popup) && !popup.contains(root)) {
          scopes.push(popup);
        }
      }
    }
    const items: Array<HTMLElement> = [];
    for (const scope of scopes) {
      for (const el of scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)) {
        if (!items.includes(el)) {
          items.push(el);
        }
      }
    }
    return items
      .filter(
        (el) =>
          el.getClientRects().length > 0 &&
          el.tabIndex >= 0 &&
          el.getAttribute("aria-disabled") !== "true" &&
          !el.closest("[data-walkthrough-cursor]"),
      )
      .sort((a, b) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1,
      );
  };

  /**
   * A compact keyboard-only pass: tab into the demo, move focus, use the
   * composite widget under focus if there is one.
   * Browser default Tab movement does not run for synthesized events, so the
   * same visible focus order is reproduced manually after the keydown.
   */
  const keyboardTour = async () => {
    const items = navigationFocusables();
    if (items.length === 0 || signal.aborted) {
      return;
    }
    if (cursor) {
      cursor.style.opacity = "0";
    }

    const compositeIndex = items.findIndex(compositeControl);
    const targetIndex =
      compositeIndex >= 0 && compositeIndex < 3
        ? compositeIndex
        : Math.min(items.length - 1, 1);
    let index = -1;
    while (index < targetIndex && !signal.aborted) {
      const active = index >= 0 ? items[index] : keyboardTarget(root);
      // Focus traps consume Tab themselves; synthesized keys never get browser
      // default movement either way, so the visible demo order continues below.
      key("Tab", active, false);
      await sleep(reduced ? 80 : 120, signal);
      if (signal.aborted) {
        break;
      }
      index += 1;
      focusKeyboard(items[index]);
      await sleep(reduced ? 180 : 280, signal);
    }
    if (index >= 0 && !signal.aborted) {
      const current = items[index];
      if (compositeControl(current)) {
        const vertical = verticalComposite(current);
        let compositeCurrent = current;
        const pressCompositeKey = (keyName: string) => {
          const target = keyboardTarget(compositeCurrent);
          key(keyName, target);
          const active = activeHTMLElement();
          compositeCurrent =
            active && inPlaybackScope(active) && active !== target
              ? active
              : conceptualCompositeMove(target, keyName);
          markKeyboardFocus(compositeCurrent);
        };
        pressCompositeKey(vertical ? "ArrowDown" : "ArrowRight");
        await sleep(reduced ? 180 : 300, signal);
        if (!signal.aborted) {
          pressCompositeKey(vertical ? "ArrowUp" : "ArrowLeft");
          await sleep(reduced ? 150 : 240, signal);
        }
      } else if (items.length > 1) {
        key("Shift+Tab", current, false);
        index = Math.max(0, index - 1);
        focusKeyboard(items[index]);
        await sleep(reduced ? 150 : 220, signal);
      }
    }
  };

  /** Programmatic focus belongs to the show, not to the person watching it. */
  const restoreInitialFocus = () => {
    const active = activeHTMLElement();
    if (initialActive && initialActive !== document.body && initialActive.isConnected) {
      initialActive.focus({ preventScroll: true });
    } else if (active && inPlaybackScope(active)) {
      active.blur();
    }
    clearKeyboardFocus();
  };

  const typeInto = async (el: HTMLElement, text: string) => {
    const field = el.closest("input") ?? el.closest("textarea");
    if (!field) {
      return;
    }
    const proto = field.matches("textarea")
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
    field.focus({ preventScroll: true });
    for (const char of text) {
      if (signal.aborted) {
        return;
      }
      // The native setter, so React's own value tracking sees the change.
      descriptor?.set?.call(field, field.value + char);
      field.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          data: char,
          inputType: "insertText",
        }),
      );
      await sleep(reduced ? 10 : 42 + ((char.charCodeAt(0) * 7) % 30), signal);
    }
  };

  async function main() {
    if (cursorOption) {
      cursor = makeCursor(cursorOption.layer);
      Object.assign(cursor.style, {
        position: cursorOption.layer === "top" ? "fixed" : "absolute",
        inset: "0 auto auto 0",
        margin: "0",
        padding: "0",
        border: "0",
        background: "transparent",
        overflow: "visible",
        pointerEvents: "none",
        opacity: "0",
        transformOrigin: "0 0",
        transitionProperty: "transform, opacity",
        transitionTimingFunction: "cubic-bezier(0.65, 0, 0.35, 1)",
        zIndex: "2147483647",
        filter: "drop-shadow(0 1px 2px rgb(0 0 0 / 0.35))",
      });
      cursorOption.host.append(cursor);
      if (cursorOption.layer === "top") {
        document.body.append(cursor);
        cursor.showPopover();
      }
    }
    // Starts from the middle of the demo, as if the pointer had just arrived.
    const first = root.getBoundingClientRect();
    placeCursor(
      { x: first.left + first.width * 0.8, y: first.top + first.height },
      false,
    );
    await sleep(60, signal);

    // Card loops are cut short, so their keyboard-only pass leads the reel;
    // full-length preview playback still finishes with it.
    if (card && keyboardNavigation && !signal.aborted) {
      await keyboardTour();
      restoreInitialFocus();
    }

    for (const step of steps) {
      // Pressing here would count as an outside press for whatever is open.
      if (card) {
        while (openElsewhere() && !signal.aborted) {
          await sleep(250, signal);
        }
      }
      if (signal.aborted) {
        break;
      }
      if (card && (step.popup || step.page)) {
        continue;
      }
      const scrolledFrom = { x: window.scrollX, y: window.scrollY };
      if ("wait" in step) {
        await sleep(step.wait, signal);
      } else if ("run" in step) {
        step.run(root);
      } else if ("key" in step) {
        const target = step.target
          ? await waitFor(root, step.target, card, signal)
          : null;
        if (target) {
          await moveTo(target);
          if (!signal.aborted) {
            target.focus({ preventScroll: true });
          }
        }
        if (!signal.aborted) {
          key(step.key, target);
        }
      } else if ("scroll" in step) {
        const el = await waitFor(root, step.scroll, card, signal);
        if (el) {
          await moveTo(el);
          if (!signal.aborted) {
            el.scrollBy({ top: step.by, behavior: reduced ? "auto" : "smooth" });
          }
        }
      } else {
        const target =
          "hover" in step
            ? step.hover
            : "click" in step
              ? step.click
              : "context" in step
                ? step.context
                : step.type;
        const el = await waitFor(root, target, card, signal);
        if (!el) {
          continue;
        }
        await moveTo(el);
        if (signal.aborted) {
          break;
        }
        if ("hover" in step) {
          hover(el, centre(el));
          await sleep(320, signal);
        } else if ("click" in step) {
          await press(el);
        } else if ("context" in step) {
          const at = centre(el);
          hover(el, at);
          fire(el, "pointerdown", at, 2, true, 2);
          fire(el, "mousedown", at, 2, true, 2);
          fire(el, "contextmenu", at, 0, true, 2);
          fire(el, "pointerup", at, 0, true, 2);
          fire(el, "mouseup", at, 0, true, 2);
        } else {
          await press(el);
          if (!signal.aborted) {
            await typeInto(el, step.text);
          }
        }
      }
      // A demo that scrolls something into view can take the page with it.
      if (
        card &&
        (window.scrollY !== scrolledFrom.y || window.scrollX !== scrolledFrom.x) &&
        performance.now() - lastInput > 1200
      ) {
        window.scrollTo({
          left: scrolledFrom.x,
          top: scrolledFrom.y,
          behavior: "instant",
        });
      }
      await sleep(step.after ?? 380, signal);
    }

    if (!card && keyboardNavigation && !signal.aborted) {
      await keyboardTour();
    }
    if (!signal.aborted) {
      await sleep(500, signal);
      if (!card && keyboardNavigation) {
        restoreInitialFocus();
      }
    }
    cleanup();
    if (!signal.aborted) {
      stop();
      onDone();
    }
  }

  function cleanup() {
    clearKeyboardFocus();
    if (hovered) {
      const at = position ?? { x: 0, y: 0 };
      fire(hovered, "pointerout", at);
      fire(hovered, "pointerleave", at, 0, false);
      fire(hovered, "mouseleave", at, 0, false);
      hovered = null;
    }
    cursor?.remove();
    cursor = null;
  }

  // A real person taking over ends the show.
  const takeOver = (event: Event) => {
    if (event.isTrusted) {
      stop();
      onDone();
    }
  };
  root.addEventListener("click", keepPage, true);
  root.addEventListener("pointerdown", takeOver, true);
  root.addEventListener("keydown", takeOver, true);

  function stop() {
    control.abort();
    root.removeEventListener("click", keepPage, true);
    root.removeEventListener("pointerdown", takeOver, true);
    root.removeEventListener("keydown", takeOver, true);
    cleanup();
  }

  void main().catch(() => {
    stop();
    onDone();
  });

  return { stop };
}
