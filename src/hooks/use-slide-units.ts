"use client";

import { useMemo, useState } from "react";
import { useDeck } from "@/app-shell/deck-context";
import { keepKeys, slideUnits, type Keyed, type SlideUnit } from "@/domain/deck/units";

export type KeyedUnit = SlideUnit & { key: string };

/** The deck's slides, each with a key that stays with it when slides are moved, added or removed. */
export function useSlideUnits(): KeyedUnit[] {
  const { deck, src, key } = useDeck();
  const units = useMemo(() => slideUnits(deck, src), [deck, src]);
  const [known, setKnown] = useState<{ file: string; units: SlideUnit[]; keys: Keyed[] }>(() => ({ file: key, units, keys: keepKeys([], units.map((u) => u.text)) }));
  let keys = known.keys;
  if (known.units !== units) {
    keys = keepKeys(known.file === key ? known.keys : [], units.map((u) => u.text));
    setKnown({ file: key, units, keys });
  }
  return useMemo(() => units.map((u, i) => ({ ...u, key: `${key}#${keys[i].key}` })), [units, keys, key]);
}
