import { useEffect, useEffectEvent, useRef, useState } from "react";
import { bestVoice } from "@/domain/voice";
import { DEFAULT_VOICE, type NaturalVoice, type Voice } from "@/stores/voice";
import { useHost } from "./host";
import { fetchVoice, hasVoice, naturalOf, presenting } from "./natural";

const isNatural = (v: Voice): v is NaturalVoice => v !== "device";
export const canSpeak = () => typeof speechSynthesis !== "undefined";
/** It begins once it can go on to the end. If that takes longer than this, rather with a wait here and there. */
const PATIENCE = 300_000;
/** How long something without words is shown. */
const SILENT = 2500;

function sayWithDevice(text: string, done: () => void): () => void {
  if (!canSpeak()) {
    const wait = setTimeout(done, 1500 + text.length * 60);
    return () => clearTimeout(wait);
  }
  const words = new SpeechSynthesisUtterance(text);
  words.voice = bestVoice(speechSynthesis.getVoices(), navigator.language);
  words.onend = words.onerror = done;
  // Some browsers drop what is said right after stopping what came before.
  const wait = setTimeout(() => speechSynthesis.speak(words), 80);
  return () => {
    clearTimeout(wait);
    words.onend = words.onerror = null;
    speechSynthesis.cancel();
  };
}

/** How many lines are made, and about how long the others take. */
export interface Progress {
  made: number;
  of: number;
  seconds: number | null;
}

interface Speech {
  voice: Voice;
  speaking: boolean;
  /** Changes with what is to be said, also where the words are the same. */
  id: string;
  text: string;
  /** What is said soon, this one first: it begins once it can go on to the end of these without a wait. */
  soon: string[];
  /** All other texts, for later. */
  rest: string[];
  onDone(): void;
}

/** Says `text` while `speaking`, and gets what follows ready meanwhile. */
export function useSpeech({ voice, speaking, id, text, soon, rest, onDone }: Speech) {
  /** How much of the voice is here, in percent; null when it is, or is not needed. */
  const [loading, setLoading] = useState<number | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [problem, setProblem] = useState(false);
  const done = useEffectEvent(onDone);
  // What cannot be loaded is not asked for again until the voice is chosen anew.
  const [tried, setTried] = useState(voice);
  if (tried !== voice) {
    setTried(voice);
    setProblem(false);
  }
  /** It has begun to speak: from here on it only waits where it must. */
  const begun = useRef(false);
  useEffect(() => {
    if (!speaking) begun.current = false;
  }, [speaking]);
  const natural = isNatural(voice) && !problem;
  // On a tour, the page has seen to that for the whole file.
  const mustWait = useEffectEvent((since: number) => useHost.getState().play === undefined && !begun.current && Date.now() - since < PATIENCE && !naturalOf(voice).canGoOn(soon, voice));

  useEffect(() => presenting(), []);
  useEffect(() => naturalOf(voice).again(), [voice]);

  const now = soon.join("\n");
  useEffect(() => {
    if (natural && speaking) void naturalOf(voice).want(now.split("\n").filter(Boolean), voice);
  }, [natural, speaking, voice, now]);
  const later = rest.join("\n");
  useEffect(() => {
    if (!natural || !speaking) return;
    const from = naturalOf(voice);
    void from.ahead(later.split("\n").filter(Boolean), voice);
    return () => void from.ahead([], voice);
  }, [natural, speaking, voice, later]);

  useEffect(() => {
    if (!speaking) return;
    const finished = () => done();
    if (!text) {
      const wait = setTimeout(finished, SILENT);
      return () => clearTimeout(wait);
    }
    if (!natural) return sayWithDevice(text, finished);
    const from = naturalOf(voice);
    const audio = new Audio();
    audio.onended = finished;
    let since = Date.now();
    let over = false;
    const look = () => {
      if (over) return;
      setLoading(from.loading);
      // The download has its own message, and is no reason to be impatient with what comes after it.
      if (from.loading !== null) since = Date.now();
      if (from.broken || from.isBad(text, voice)) {
        leave();
        return setProblem(true);
      }
      const url = from.sound(text, voice);
      if (!url || mustWait(since)) {
        if (Date.now() - since > 400) setWaiting(true);
        return;
      }
      leave();
      begun.current = true;
      audio.src = url;
      // The browser may refuse sound before the first click on a page.
      audio.play().catch(() => audio.onended && finished());
    };
    const unwatch = from.watch(look);
    const again = setInterval(look, 500);
    const leave = () => {
      over = true;
      unwatch();
      clearInterval(again);
      setLoading(null);
      setWaiting(false);
    };
    look();
    return () => {
      leave();
      audio.onended = null;
      audio.pause();
    };
  }, [speaking, voice, id, text, natural]);

  const every = [...new Set([...soon, ...rest])].filter(Boolean).join("\n");
  useEffect(() => {
    if (!natural || !speaking) return;
    const from = naturalOf(voice);
    const texts = every.split("\n");
    const look = setInterval(() => {
      const made = texts.filter((t) => from.sound(t, voice)).length;
      const ms = from.left(texts, voice);
      const next = made === texts.length ? null : { made, of: texts.length, seconds: ms === null ? null : Math.max(5, Math.ceil(ms / 5000) * 5) };
      setProgress((old) => (old?.made === next?.made && old?.seconds === next?.seconds && old?.of === next?.of ? old : next));
    }, 500);
    return () => {
      clearInterval(look);
      setProgress(null);
    };
  }, [natural, speaking, voice, every]);

  return { loading, waiting: waiting || loading !== null, progress, problem };
}

/** Gets the voice for a deck ready before anyone presents it. Only where one was read aloud before. */
export function useAhead(texts: string[], voice: Voice, on: boolean) {
  const all = texts.join("\n");
  useEffect(() => {
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!on || !isNatural(voice) || !all || saving) return;
    const from = naturalOf(voice);
    void from.ahead(all.split("\n"), voice);
    return () => void from.ahead([], voice);
  }, [all, voice, on]);
}

/** The page itself comes first. */
const SETTLED = 2000;

/** Downloads a voice while someone looks at the page, so that the first Play does not wait for it. */
export function useEarlyVoice(on: boolean, voice: Voice = DEFAULT_VOICE) {
  useEffect(() => {
    const { saveData, type, effectiveType } = (navigator as { connection?: { saveData?: boolean; type?: string; effectiveType?: string } }).connection ?? {};
    if (!on || !isNatural(voice) || saveData || type === "cellular" || effectiveType?.includes("2g") || !navigator.locks || typeof caches === "undefined") return;
    let gone = false;
    const wait = setTimeout(async () => {
      if (!useHost.getState().on && !(await hasVoice(voice).catch(() => true)) && !gone) fetchVoice(voice);
    }, SETTLED);
    // One that has begun goes on: whoever pressed Play waits for it.
    return () => {
      gone = true;
      clearTimeout(wait);
    };
  }, [on, voice]);
}
