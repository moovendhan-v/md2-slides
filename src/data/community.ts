import type { TemplateRecord } from "@/engine/types";

/** The community templates with their decks, fetched the first time they are needed. */
export const loadCommunity = async (): Promise<TemplateRecord[]> => (await import("./community.generated.json")).default.templates as unknown as TemplateRecord[];
