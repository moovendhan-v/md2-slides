"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Icon } from "@/components/common/icon";

import type { ExportFormat } from "./public-types";

const OPTIONS: { id: ExportFormat; icon: string; label: string; description: string }[] = [
  { id: "pdf", icon: "file-pdf", label: "PDF", description: "Print one slide per page. Pick “Save as PDF” as the printer." },
  { id: "markdown", icon: "file-md", label: "Markdown", description: "The deck’s .md source, to keep or edit elsewhere." },
  { id: "md2slides", icon: "arrow-square-out", label: "More on md2slides", description: "Open the deck on md2slides for an offline HTML presenter or PowerPoint." },
];

/** Export from the studio toolbar. Files are made in the browser. */
export function ExportDialog({ open, onOpenChange, formats, onExport }: { open: boolean; onOpenChange: (open: boolean) => void; formats: ExportFormat[]; onExport: (f: ExportFormat) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export</DialogTitle>
          <DialogDescription>Files are made in your browser.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {OPTIONS.filter((o) => formats.includes(o.id)).map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                onOpenChange(false);
                onExport(o.id);
              }}
              className="flex items-start gap-3 rounded-lg border border-border p-3 text-left hover:bg-accent"
            >
              <Icon name={o.icon} className="mt-0.5 text-xl" />
              <span className="flex flex-col gap-0.5">
                <span className="text-[13px] font-medium">{o.label}</span>
                <span className="text-xs text-muted-foreground">{o.description}</span>
              </span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
