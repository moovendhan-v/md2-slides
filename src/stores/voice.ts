import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Made faster than they are said. */
export const QUICK_VOICES = [["eleanor", "Eleanor", "Calm"], ["otis", "Otis", "Deep"], ["edith", "Edith", "Older, soft"], ["frank", "Frank", "Older, rough"]] as const;
/** From a model ten times as large, which takes a while to make each sentence. */
export const FULL_VOICES = [["af_heart", "Heart", "American"], ["am_michael", "Michael", "American"], ["bf_emma", "Emma", "British"], ["bm_george", "George", "British"]] as const;
export type NaturalVoice = (typeof QUICK_VOICES | typeof FULL_VOICES)[number][0];
export type Voice = "device" | NaturalVoice;
/** Where nobody chose another one. */
export const DEFAULT_VOICE = "af_heart" satisfies NaturalVoice;
/** Where it waits until someone goes on. */
export type Stops = "never" | "slide" | "point";

interface VoiceState {
  voice: Voice;
  /** Someone read a deck aloud here before, so the voice may be prepared the next time. */
  used: boolean;
  stops: Stops;
  /** What is being said stands out. */
  mark: boolean;
  /** Read the speaker notes, where there are some. */
  notes: boolean;
  set: (patch: Partial<Omit<VoiceState, "set">>) => void;
}

export const VOICE_KEY = "md2slides.voice";

/** How decks are read aloud, remembered in this browser. */
export const useVoice = create<VoiceState>()(
  persist((set) => ({ voice: DEFAULT_VOICE, used: false, stops: "never", mark: true, notes: false, set: (patch) => set(patch) }), {
    name: VOICE_KEY,
    version: 1,
    // Eleanor was what everybody began with. Whoever has read a deck aloud keeps the voice they know.
    migrate: (old) => {
      const was = old as VoiceState;
      return was.voice === "eleanor" && !was.used ? { ...was, voice: DEFAULT_VOICE } : was;
    },
  }),
);
