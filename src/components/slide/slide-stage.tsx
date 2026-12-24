"use client";

import { useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { hasTransition, transitionCss } from "@/domain/deck/slide-frame";
import { calm } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface Props extends ComponentProps<"div"> {
  /** Which slide this is. When it changes, the new slide comes in over the one that was here. */
  id: string;
  /** Its place in the deck: going back plays a transition the other way round. */
  place: number;
  transition: string;
  /** What is shown leaving when the same slide is played again. */
  before?: ReactNode;
  children: ReactNode;
}

interface Shown {
  id: string;
  place: number;
  children: ReactNode;
  /** The transition that is playing, with the slide that leaves. */
  move: { name: string; back: boolean; id: string; leaving: ReactNode } | null;
}

const FULL: CSSProperties = { position: "absolute", inset: 0, pointerEvents: "none" };

/**
 * Shows one slide and plays the transition to the next. The slide that leaves stays until the new one is
 * in, so there is never a gap between them, and it is not drawn anew.
 */
export function SlideStage({ id, place, transition, before, children, className, style, ...rest }: Props) {
  const [shown, setShown] = useState<Shown>({ id, place, children, move: null });
  let now = shown;
  if (shown.id !== id || shown.children !== children) {
    let move = shown.move;
    if (shown.id !== id) {
      const again = shown.place === place && before !== undefined;
      move = hasTransition(transition) && !calm() ? { name: transition, back: place < shown.place, id: again ? `before ${id}` : shown.id, leaving: again ? before : shown.children } : null;
    }
    now = { id, place, children, move };
    setShown(now);
  }
  const { move } = now;
  const pages = [
    move && (
      <div key={move.id} inert aria-hidden style={{ ...FULL, animation: transitionCss(move.name, true) }}>
        {move.leaving}
      </div>
    ),
    <div
      key={id}
      style={move ? { position: "relative", animation: transitionCss(move.name) } : undefined}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setShown((s) => (s.id === id ? { ...s, move: null } : s));
      }}
    >
      {children}
    </div>,
  ];
  return (
    <div {...rest} className={cn("relative", move && "overflow-hidden", className)} style={{ ...style, ...(move ? { perspective: 1600, "--tr-way": move.back ? -1 : 1 } : {}) } as CSSProperties}>
      {pages}
    </div>
  );
}
