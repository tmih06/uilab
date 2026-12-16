// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { Button } from "@/components/ui/action-button";
import { useLabels, useLocale } from "@/components/ui/i18n";
import { ArrowDown, Sparkle } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { Panel, Shell } from "@/components/ui/surface";
import { useHydrated } from "@/lib/component-utils";
import { enter, exit } from "@/lib/motion-tokens";
import { scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/agent-avatar";

const MotionButton = motion.create(Button);

export type ThreadMessage = {
  id: string;
  role: "user" | "assistant";
  content: React.ReactNode;
  /** ISO timestamp; drives grouping, date dividers and the hover time. */
  at: string;
  /** Name shown at the start of a group; defaults to `userName` / `agentName`. */
  author?: string;
  streaming?: boolean;
};

export type ChatThreadSkeletonOptions = {
  /** Number of message placeholders before the real cardinality is known. */
  count?: number;
};

export type ChatThreadProps = {
  /** Pass null while the messages are loading. */
  data: { messages: Array<ThreadMessage>; unreadFrom?: string } | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: ChatThreadSkeletonOptions;
  density?: "default" | "dense";
  agentName?: string;
  userName?: string;
  /** Custom avatar per role; defaults to deterministic Winkfold avatars. */
  renderAvatar?: (message: ThreadMessage) => React.ReactNode;
  /** Height of the scroll area. */
  height?: number | string;
  /**
   * No shell or panel: the thread is just the scroll area and fills its parent
   * (`height` defaults to 100%). For full screens where the thread is the page.
   */
  bare?: boolean;
  /** Rendered after the last message, inside the scroll area (e.g. follow-up chips). */
  footer?: React.ReactNode;
  /** Space kept free at the bottom, in px, for a composer that floats over the thread. */
  bottomInset?: number;
  /** Classes for the message column, e.g. `mx-auto max-w-3xl` to centre it. */
  contentClassName?: string;
  /** BCP 47 locale for times and dates, e.g. `he-IL`. */
  locale?: string;
  /** UI strings, for translating the thread. */
  labels?: Partial<ChatThreadLabels>;
  className?: string;
};

export type ChatThreadLabels = {
  /** Screen-reader announcement while the conversation is loading. */
  loading: string;
  conversation: string;
  today: string;
  yesterday: string;
  unread: string;
  jumpToLatest: string;
  /** Count of messages that arrived while scrolled away. */
  fresh: (count: number) => string;
};

const defaultLabels: ChatThreadLabels = {
  loading: "Loading conversation",
  conversation: "Conversation",
  today: "Today",
  yesterday: "Yesterday",
  unread: "Unread",
  jumpToLatest: "Jump to latest",
  fresh: (count) => `${count} new`,
};

/** Turns from the same side within this window share one header. */
const GROUP_MS = 5 * 60_000;
/** How close to the bottom still counts as "following" the conversation. */
const STICK_PX = 48;

const time = (iso: string, locale: string) =>
  new Date(iso).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });

function dayLabel(iso: string, locale: string, labels: ChatThreadLabels) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) {
    return labels.today;
  }
  if (date.toDateString() === yesterday.toDateString()) {
    return labels.yesterday;
  }
  return date.toLocaleDateString(locale, { month: "long", day: "numeric" });
}

// Day boundaries depend on the viewer's time zone, which prerendered HTML can't
// know: until hydration they're computed in UTC so both renders agree.
export function ChatThread({
  data,
  loading = false,
  skeleton,
  ...props
}: ChatThreadProps) {
  const scaffoldLabels = useLabels("chat-thread", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <ChatThreadLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <ChatThreadSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <ChatThreadLoaded {...props} data={data} />;
}

function ChatThreadLoaded({
  data,
  density = "default",
  agentName = "Assistant",
  userName = "You",
  renderAvatar,
  height,
  bare = false,
  footer,
  bottomInset = 0,
  contentClassName,
  locale: localeProp,
  labels: labelOverrides,
  className,
}: Omit<ChatThreadProps, "data" | "loading" | "skeleton"> & {
  data: { messages: Array<ThreadMessage>; unreadFrom?: string };
}) {
  const locale = useLocale(localeProp);
  const labels = useLabels("chat-thread", defaultLabels, labelOverrides);
  const hydrated = useHydrated();
  const dayKey = (iso: string) =>
    hydrated ? new Date(iso).toDateString() : iso.slice(0, 10);
  const { messages, unreadFrom } = data;
  const dense = density === "dense";
  const reduce = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [away, setAway] = useState(false);
  // Message count when the reader scrolled away; anything after is "new".
  const [seen, setSeen] = useState(messages.length);
  const fresh = away ? Math.max(messages.length - seen, 0) : 0;
  const streaming = messages.some((m) => m.streaming);

  const toBottom = (smooth: boolean) => {
    const el = scroller.current;
    if (el) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth && !reduce ? "smooth" : "auto",
      });
    }
  };

  // Stick to the bottom while following, including as a streamed answer grows.
  useLayoutEffect(() => {
    if (following.current) {
      toBottom(false);
    }
  });
  useEffect(() => {
    const node = content.current;
    if (!node) {
      return;
    }
    const observer = new ResizeObserver(() => following.current && toBottom(false));
    observer.observe(node);
    return () => observer.disconnect();
    // oxlint-disable-next-line react/exhaustive-deps
  }, []);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) {
      return;
    }
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_PX;
    following.current = atBottom;
    if (atBottom !== !away) {
      setAway(!atBottom);
      if (!atBottom) {
        setSeen(messages.length);
      }
    }
  };

  const avatar = (message: ThreadMessage) =>
    renderAvatar?.(message) ??
    (message.role === "assistant" ? (
      <span
        aria-hidden="true"
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand"
      >
        <Sparkle weight="fill" className="size-3.5" />
      </span>
    ) : (
      <Avatar name={message.author ?? userName} size="sm" kind="person" />
    ));

  return (
    <MotionConfig reducedMotion="user">
      <Frame bare={bare} className={className}>
        <div
          ref={scroller}
          onScroll={onScroll}
          role="log"
          aria-label={labels.conversation}
          aria-busy={streaming || undefined}
          tabIndex={0}
          className={cn(scrolling.y, "overflow-x-hidden overscroll-contain outline-none")}
          style={{ height: height ?? (bare ? "100%" : 420) }}
        >
          <div
            ref={content}
            className={cn(
              "flex flex-col",
              dense ? "gap-1 p-3" : "gap-1.5 px-4 py-5",
              contentClassName,
            )}
            style={bottomInset ? { paddingBottom: bottomInset + 20 } : undefined}
          >
            <AnimatePresence initial={false}>
              {messages.map((message, i) => {
                const prev = messages[i - 1];
                const newDay = !prev || dayKey(prev.at) !== dayKey(message.at);
                const grouped =
                  !newDay &&
                  prev?.role === message.role &&
                  new Date(message.at).getTime() - new Date(prev.at).getTime() <
                    GROUP_MS &&
                  message.id !== unreadFrom;
                const user = message.role === "user";
                const name = message.author ?? (user ? userName : agentName);

                return (
                  <Fragment key={message.id}>
                    {newDay && <Divider label={dayLabel(message.at, locale, labels)} />}
                    {message.id === unreadFrom && (
                      <Divider label={labels.unread} tone="brand" />
                    )}
                    <motion.article
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0, transition: enter }}
                      exit={{ opacity: 0, transition: exit }}
                      aria-label={`${name}, ${time(message.at, locale)}`}
                      // Times are formatted in the viewer's time zone, which can differ from the server's.
                      suppressHydrationWarning
                      className={cn(
                        "group flex gap-2.5",
                        user && "flex-row-reverse",
                        !grouped && i > 0 && (dense ? "mt-2" : "mt-4"),
                      )}
                    >
                      {!dense &&
                        (grouped ? (
                          <span aria-hidden="true" className="w-7 shrink-0" />
                        ) : (
                          avatar(message)
                        ))}
                      <div
                        className={cn(
                          "flex min-w-0 flex-col gap-1",
                          // Assistant turns stretch so rich content (cards, carousels) gets the
                          // full column instead of the width of the text beside it.
                          user ? "items-end" : "items-stretch",
                          user ? "max-w-[80%]" : "max-w-[92%] flex-1",
                        )}
                      >
                        {!grouped && (
                          <p
                            className={cn(
                              "flex items-baseline gap-2 text-[0.8125rem]",
                              user && "flex-row-reverse",
                            )}
                          >
                            <span className="font-medium">{name}</span>
                            <time
                              dateTime={message.at}
                              suppressHydrationWarning
                              className="text-xs text-muted-foreground tabular-nums opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                            >
                              {time(message.at, locale)}
                            </time>
                          </p>
                        )}
                        <div
                          // Plain-text messages pick their own direction; rich content follows the page.
                          dir={typeof message.content === "string" ? "auto" : undefined}
                          className={cn(
                            // max-w-full keeps rich content (tool calls, source lists) inside the column.
                            "max-w-full text-sm leading-relaxed",
                            user &&
                              "rounded-2xl bg-surface-raised px-3.5 py-2 whitespace-pre-wrap",
                            user && !grouped && "rounded-se-md",
                          )}
                        >
                          {message.content}
                          {message.streaming && (
                            <span
                              aria-hidden="true"
                              className="ms-0.5 inline-block h-[1.1em] w-[2px] translate-y-[3px] animate-pulse rounded-full bg-brand motion-reduce:animate-none"
                            />
                          )}
                        </div>
                      </div>
                    </motion.article>
                  </Fragment>
                );
              })}
            </AnimatePresence>
            {footer}
          </div>
        </div>

        <AnimatePresence>
          {away && (
            <MotionButton
              variant="raised"
              icon={ArrowDown}
              iconWeight="bold"
              onClick={() => {
                following.current = true;
                setAway(false);
                toBottom(true);
              }}
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: enter }}
              exit={{ opacity: 0, y: 4, transition: exit }}
              style={{ bottom: bottomInset + 12 }}
              className="absolute left-1/2 -translate-x-1/2 transition-[background-color,scale]"
            >
              {labels.jumpToLatest}
              {fresh > 0 && (
                <span className="text-muted-foreground tabular-nums">
                  · {labels.fresh(fresh)}
                </span>
              )}
            </MotionButton>
          )}
        </AnimatePresence>
      </Frame>
    </MotionConfig>
  );
}

function ChatThreadSkeleton({
  data,
  density = "default",
  height,
  bare = false,
  bottomInset = 0,
  contentClassName,
  labels: labelOverrides,
  className,
  skeleton,
}: Omit<ChatThreadProps, "loading">) {
  const labels = useLabels("chat-thread", defaultLabels, labelOverrides);
  const count = skeleton?.count ?? data?.messages.length ?? 4;
  const dense = density === "dense";

  return (
    <Frame bare={bare} className={className}>
      <div
        role="log"
        aria-label={labels.conversation}
        aria-busy="true"
        tabIndex={0}
        className={cn(scrolling.y, "overflow-x-hidden overscroll-contain outline-none")}
        style={{ height: height ?? (bare ? "100%" : 420) }}
      >
        <SkeletonGroup
          label={labels.loading}
          className={cn(
            "flex flex-col",
            dense ? "gap-1 p-3" : "gap-1.5 px-4 py-5",
            contentClassName,
          )}
          style={bottomInset ? { paddingBottom: bottomInset + 20 } : undefined}
        >
          {Array.from({ length: count }, (_, i) => {
            const role = skeletonRole(i);
            const grouped = i > 0 && role === skeletonRole(i - 1) && i % 5 !== 0;
            return (
              <ThreadMessageSkeleton
                key={i}
                index={i}
                role={role}
                grouped={grouped}
                dense={dense}
              />
            );
          })}
        </SkeletonGroup>
      </div>
    </Frame>
  );
}

const roles = ["assistant", "user", "assistant", "assistant", "user"] as const;
const skeletonRole = (index: number) => roles[index % roles.length];

const assistantLines = [
  ["w-11/12", "w-4/5", "w-3/5"],
  ["w-4/5", "w-11/12"],
  ["w-11/12", "w-3/5", "w-2/5"],
] as const;
const userWidths = ["w-44", "w-56", "w-36"] as const;

/** Geometry mirrors a grouped turn: avatar/header once, then text or a bubble. */
function ThreadMessageSkeleton({
  index,
  role,
  grouped,
  dense,
}: {
  index: number;
  role: "user" | "assistant";
  grouped: boolean;
  dense: boolean;
}) {
  const user = role === "user";
  const lines = assistantLines[index % assistantLines.length];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex gap-2.5",
        user && "flex-row-reverse",
        !grouped && index > 0 && (dense ? "mt-2" : "mt-4"),
      )}
    >
      {!dense &&
        (grouped ? (
          <span className="w-7 shrink-0" />
        ) : (
          <Skeleton className="size-7 shrink-0 rounded-full" />
        ))}
      <div
        className={cn(
          "flex min-w-0 flex-col gap-1",
          user ? "max-w-[80%] items-end" : "max-w-[92%] flex-1 items-stretch",
        )}
      >
        {!grouped && (
          <div className={cn("flex items-baseline gap-2", user && "flex-row-reverse")}>
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-2.5 w-9" />
          </div>
        )}
        {user ? (
          <div
            className={cn(
              "rounded-2xl bg-surface-raised px-3.5 py-2",
              !grouped && "rounded-se-md",
            )}
          >
            <Skeleton className={cn("h-3.5", userWidths[index % userWidths.length])} />
          </div>
        ) : (
          <div className="flex flex-col gap-2 pt-1">
            {lines.map((width, line) => (
              <Skeleton
                key={line}
                className={cn("h-3.5", width)}
                style={{ animationDelay: `${(line + 1) * 120}ms` }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Frame({
  bare,
  className,
  children,
}: {
  bare: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  if (bare) {
    return <div className={cn("relative h-full w-full", className)}>{children}</div>;
  }
  return (
    <Shell className={cn("w-full max-w-2xl", className)}>
      <Panel className="relative overflow-hidden">{children}</Panel>
    </Shell>
  );
}

function Divider({ label, tone }: { label: string; tone?: "brand" }) {
  // A centred pill instead of a hairline rule; the thread has no borders.
  return (
    <div
      role="separator"
      aria-label={label}
      suppressHydrationWarning
      className="my-3 flex justify-center"
    >
      <span
        suppressHydrationWarning
        className={cn(
          "rounded-full px-2.5 py-0.5 text-[0.6875rem] font-medium",
          tone === "brand"
            ? "bg-brand/15 text-brand"
            : "bg-tint-soft text-muted-foreground",
        )}
      >
        {label}
      </span>
    </div>
  );
}
