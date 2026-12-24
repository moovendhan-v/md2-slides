/** A diagram as a deck of one slide. `id` becomes the file's name. */
export function diagramDeck(name: string, code: string) {
  const title = name.replace(/\s+/g, " ").trim() || "Untitled diagram";
  const id = title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60) || "diagram";
  return { id, name: title, look: {}, md: `## ${title}\n${diagramMarkdown(code)}` };
}

/** The diagram as it is written in a deck or any other Markdown file. */
export const diagramMarkdown = (code: string) => `\`\`\`arch\n${code.replace(/\s+$/, "")}\n\`\`\``;
