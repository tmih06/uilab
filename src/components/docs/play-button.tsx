"use client";

import { Play, Stop } from "@phosphor-icons/react";
import { Button } from "@/components/ui/action-button";

/**
 * Starts the component's walkthrough, and stops it while it runs. A person
 * using the demo themselves also ends it.
 */
export function PlayButton({
  playing,
  onPlay,
  onStop,
}: {
  playing: boolean;
  onPlay: () => void;
  onStop: () => void;
}) {
  return (
    <Button
      onClick={playing ? onStop : onPlay}
      icon={playing ? Stop : Play}
      aria-pressed={playing}
      data-testid="walkthrough-toggle"
    >
      {playing ? "Stop" : "Play"}
    </Button>
  );
}
