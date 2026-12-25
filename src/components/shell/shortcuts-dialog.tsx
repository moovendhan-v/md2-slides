"use client";

import { Kbd } from "@/components/common/controls";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUi } from "@/stores/ui";

const GROUPS: { title: string; keys: [string, string[]][] }[] = [
  {
    title: "Editing",
    keys: [
      ["Search files and commands", ["⌘", "K"]],
      ["Commit changes", ["⌘", "S"]],
      ["Comment on the slide", ["⌘", "Alt", "M"]],
      ["Insert a block (on an empty line)", ["/"]],
      ["Move the page in focus", ["Alt", "← →"]],
      ["Show this list", ["?"]],
    ],
  },
  {
    title: "Presenting",
    keys: [
      ["Start presenting", ["⌘", "↵"]],
      ["Next / previous", ["→", "←"]],
      ["Slide overview", ["O"]],
      ["Pen", ["D"]],
      ["Laser pointer", ["L"]],
      ["Black screen", ["B"]],
      ["Only the slide", ["S"]],
      ["Full screen", ["F"]],
      ["Exit", ["Esc"]],
    ],
  },
];

export function ShortcutsDialog() {
  const open = useUi((s) => s.modal === "shortcuts");
  const close = useUi((s) => s.closeModal);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>On Windows and Linux, use Ctrl in place of ⌘.</DialogDescription>
        </DialogHeader>
        {GROUPS.map((g) => (
          <section key={g.title} className="flex flex-col gap-1">
            <h3 className="pb-1 text-xs font-semibold text-muted-foreground">{g.title}</h3>
            {g.keys.map(([label, keys]) => (
              <div key={label} className="flex h-8 items-center justify-between text-[13px]">
                <span>{label}</span>
                <span className="flex gap-1">
                  {keys.map((k) => (
                    <Kbd key={k}>{k}</Kbd>
                  ))}
                </span>
              </div>
            ))}
          </section>
        ))}
      </DialogContent>
    </Dialog>
  );
}
