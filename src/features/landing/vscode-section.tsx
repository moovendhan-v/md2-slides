import { Icon } from "@/components/common/icon";
import { BRAND } from "@/lib/brand";
import { VSCODE } from "./content";
import { CopyCommand } from "./copy-command";
import { SectionHead } from "./section-head";

export function VsCodeSection() {
  return (
    <section id="vscode" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24">
      <div className="grid items-center gap-10 md:grid-cols-2">
        <div className="min-w-0">
          <SectionHead kicker="VS Code extension" title={VSCODE.title} sub={VSCODE.sub} />
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={`vscode:extension/${BRAND.vscodeId}`} className="flex h-10 items-center gap-2 rounded-lg bg-zinc-50 px-4 text-[14px] font-semibold text-zinc-950 hover:bg-zinc-200">
              <Icon name="code" /> Install in VS Code
            </a>
            <a href={BRAND.vscode} className="flex h-10 items-center gap-2 rounded-lg border border-zinc-800 px-4 text-[14px] text-zinc-200 hover:border-zinc-600">
              View on Marketplace <Icon name="arrow-up-right" />
            </a>
          </div>
          <div className="flex text-left">
            <CopyCommand command={`code --install-extension ${BRAND.vscodeId}`} />
          </div>
        </div>
        <ul className="flex min-w-0 flex-col gap-3">
          {VSCODE.points.map(([icon, title, text]) => (
            <li key={title} className="flex gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-zinc-800 bg-zinc-900 text-blue-400">
                <Icon name={icon} />
              </span>
              <span>
                <span className="block text-[15px] font-medium text-zinc-100">{title}</span>
                <span className="mt-1 block text-[14px] leading-relaxed text-zinc-400">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
