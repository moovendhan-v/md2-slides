"use client";

import { useState } from "react";
import { Icon } from "@/components/common/icon";
import { cn } from "@/lib/utils";
import { AI_INTRO, AI_SETUP } from "./content";
import { SectionHead } from "./section-head";

/** Connect Claude: pick the plugin, MCP or UTCP, pick the app, copy the setup. */
export function McpSection() {
  const [way, setWay] = useState(AI_SETUP[0]);
  const [clientName, setClientName] = useState(AI_SETUP[0].clients[0].name);
  const [copied, setCopied] = useState(false);
  const client = way.clients.find((c) => c.name === clientName) ?? way.clients[0];
  const copy = () =>
    navigator.clipboard?.writeText(client.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  return (
    <section id="mcp" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <div className="grid items-start gap-10 md:grid-cols-2">
        <div className="min-w-0">
          <SectionHead kicker="Claude · Plugin, MCP and UTCP" title={AI_INTRO.title} sub={AI_INTRO.sub} />
          <div className="mt-8 grid gap-3 sm:grid-cols-3" role="group" aria-label="How to connect">
            {AI_SETUP.map((w) => (
              <button
                key={w.id}
                type="button"
                aria-pressed={w === way}
                onClick={() => setWay(w)}
                className={cn("rounded-xl border p-4 text-left", w === way ? "border-blue-500 bg-blue-500/10" : "border-zinc-800 bg-zinc-900/40 hover:border-zinc-600")}
              >
                <span className="block text-[15px] font-semibold text-zinc-50">{w.name}</span>
                <span className="mt-0.5 block text-[13px] text-zinc-400">{w.hint}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-[14px] leading-relaxed text-zinc-400">{way.about}</p>
          <ol className="mt-6 flex flex-col gap-3">
            {way.steps.map(([icon, label], i) => (
              <li key={label} className="flex items-center gap-3 text-[14px] text-zinc-300">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-zinc-800 bg-zinc-900 text-blue-400">
                  <Icon name={icon} />
                </span>
                <span className="font-mono text-xs text-zinc-500">{i + 1}</span> {label}
              </li>
            ))}
          </ol>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
            <div className="flex overflow-x-auto border-b border-zinc-800" role="group" aria-label={`${way.name} setup for`}>
              {way.clients.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  aria-pressed={c === client}
                  onClick={() => setClientName(c.name)}
                  className={cn("shrink-0 border-b-2 px-4 py-3 text-[13px]", c === client ? "border-blue-500 text-zinc-50" : "border-transparent text-zinc-400 hover:text-zinc-200")}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <div className="flex items-start justify-between gap-4 px-5 pt-4">
              <p className="text-[13px] leading-relaxed text-zinc-400">{client.how}</p>
              <button type="button" onClick={copy} className="flex shrink-0 items-center gap-1.5 rounded-md border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-zinc-600">
                <Icon name={copied ? "check" : "copy"} className={copied ? "text-green-400" : undefined} /> <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <pre aria-label={`${way.name} setup for ${client.name}`} className="p-5 font-mono whitespace-pre-wrap [overflow-wrap:anywhere] text-[12.5px] leading-relaxed text-zinc-200">
              {client.code}
            </pre>
          </div>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Icon name="sparkle" className="text-violet-400" /> Then ask Claude
            </div>
            <p className="mt-2 text-[14px] leading-relaxed text-zinc-200">“{way.prompt}”</p>
            <div className="mt-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-[12px] break-words text-zinc-400">
              <span className="text-green-400">✓</span> {way.result[0]}
              <br />
              <span className="text-blue-400">→</span> {way.result[1]}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
