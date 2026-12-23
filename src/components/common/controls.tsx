"use client";

import type { ReactNode } from "react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export interface SegOption<T extends string | number> {
  id: T;
  label: ReactNode;
  icon?: string;
}

/** Segmented control used across the customizer, dialogs and presenter. */
export function Seg<T extends string | number>({ options, value, onChange, className, size = "md", pill }: {
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  size?: "sm" | "md";
  pill?: boolean;
}) {
  return (
    <div className={cn("flex flex-wrap", pill ? "gap-1.5" : "gap-0.5 rounded-lg bg-muted/60 p-0.5 ring-1 ring-border", className)}>
      {options.map((o) => {
        const on = String(o.id) === String(value);
        return (
          <button
            key={String(o.id)}
            type="button"
            onClick={() => onChange(o.id)}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap transition-colors",
              size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3 text-[13px]",
              pill ? "flex-none rounded-full ring-1" : "rounded-md",
              pill ? (on ? "bg-primary text-primary-foreground ring-foreground" : "text-muted-foreground ring-border hover:text-foreground") : on ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.icon && <Icon name={o.icon} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function ToggleRow({ label, sub, checked, onChange, icon }: { label: string; sub?: string; checked: boolean; onChange: (v: boolean) => void; icon?: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 ring-1 ring-border hover:bg-muted/60">
      {icon && <Icon name={icon} className="text-base text-muted-foreground" />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] text-foreground">{label}</span>
        {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

export function SliderRow({ label, value, min, max, step, display, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono text-foreground/85">{display ?? value}</span>
      </div>
      <Slider value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)} />
    </div>
  );
}

export function Section({ title, hint, children, className }: { title: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-2.5", className)}>
      <div className="flex items-center justify-between">
        <h4 className="text-[13px] font-medium text-foreground">{title}</h4>
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

/** Round colour chip with an active ring. */
export function Swatch({ color, css, active, onClick, title, round = true }: { color?: string; css?: string; active: boolean; onClick: () => void; title?: string; round?: boolean }) {
  return (
    <button
      type="button"
      title={title ?? color}
      onClick={onClick}
      className={cn("size-7 shrink-0 transition-transform hover:scale-110", round ? "rounded-full" : "rounded-md")}
      style={{ background: css ?? color, boxShadow: active ? `0 0 0 2px var(--background), 0 0 0 4px ${color ?? "var(--foreground)"}` : "inset 0 0 0 1px var(--border)" }}
    />
  );
}

/** Small option chip (variants, transitions, filters). */
export function Chip({ active, onClick, onMouseEnter, children, className }: { active: boolean; onClick: () => void; onMouseEnter?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      className={cn(
        "h-7 rounded-md px-2.5 text-xs ring-1 transition-colors",
        active ? "bg-card text-foreground ring-foreground" : "text-muted-foreground ring-border hover:text-foreground hover:ring-ring",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-input bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">{children}</kbd>;
}
