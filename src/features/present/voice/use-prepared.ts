import { useEffect, useMemo } from "react";
import { useDeck } from "@/app-shell/deck-context";
import { speechOf } from "@/domain/deck/speech";
import { isQuick, useVoice, VOICE_KEY } from "@/stores/voice";
import { useAhead, useEarlyVoice } from "./use-speech";

/** As many as are kept, with room for other decks. */
const MOST = 150;

/** Gets the voice for the open deck ready before it is presented, where decks were read aloud before. */
export function usePrepared(on: boolean) {
  const { deck, options } = useDeck();
  const { voice, used, notes } = useVoice();
  // The voice may be chosen in another frame of the same page.
  useEffect(() => {
    const hear = (e: StorageEvent) => {
      if (e.key === VOICE_KEY) void useVoice.persist.rehydrate();
    };
    window.addEventListener("storage", hear);
    return () => window.removeEventListener("storage", hear);
  }, []);
  const texts = useMemo(
    () => (on && used ? deck.slides.flatMap((_, i) => speechOf(deck.slides, i, options, notes)).map((l) => l.text).filter(Boolean).slice(0, MOST) : []),
    [on, used, deck.slides, options, notes],
  );
  useAhead(texts, voice, on && used);
  useEarlyVoice(on && !used && isQuick(voice));
}
