const fmt = (x: number) => `${String(Math.floor(Math.abs(x) / 60)).padStart(2, "0")}:${String(Math.abs(x) % 60).padStart(2, "0")}`;

/** What the presenter's clock says after `sec` seconds: the time so far, or what is left of the limit. */
export function timerOf(sec: number, limitMin: number) {
  const left = limitMin * 60 - sec;
  return {
    sec,
    left,
    label: limitMin ? `${left < 0 ? "+" : ""}${fmt(left)}${left < 0 ? " over" : " left"}` : fmt(sec),
    pct: limitMin ? Math.min(100, (sec / (limitMin * 60)) * 100) : 0,
    color: left < 60 ? "#ef4444" : left < 180 ? "#fbbf24" : "#4ade80",
  };
}
