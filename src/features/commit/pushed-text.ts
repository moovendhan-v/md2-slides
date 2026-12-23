import { formatSource } from "@/domain/source/slides";

/** A file as it will be committed: decks are tidied when "format on save" is on, other files are left alone. */
export const pushedText = (key: string, content: string, format: boolean) => (format && /\.md$/i.test(key) ? formatSource(content) : content);
