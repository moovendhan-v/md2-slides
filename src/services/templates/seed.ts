import { SEED_TEMPLATES, codeTemplateRecords } from "@/data";
import { loadCommunity } from "@/data/community";
import type { TemplateRecord } from "@/engine/types";

/** Built-in catalog: Markdown deck/slide templates, HTML code layouts and community templates. */
export const builtinTemplates = async (): Promise<TemplateRecord[]> => [...SEED_TEMPLATES, ...codeTemplateRecords(), ...(await loadCommunity())];
