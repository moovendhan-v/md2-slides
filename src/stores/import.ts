import { create } from "zustand";
import { useUi } from "./ui";

/** The PowerPoint file being imported, wherever it was dropped or chosen. */
export const useImport = create<{ file: File | null; choose: (file: File | null) => void }>((set) => ({
  file: null,
  choose: (file) => set({ file }),
}));

export function startImport(file: File | null = null) {
  useImport.getState().choose(file);
  useUi.getState().openModal("import");
}

/** Any file that holds slides, also those that can't be read, so that the import can say why. */
export const isPresentation = (f: Pick<File, "name">) => /\.(pptx|pptm|potx|ppsx|ppt|pps|odp|key)$/i.test(f.name);
