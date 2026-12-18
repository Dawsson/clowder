/** A piece of a search result's text. */
export interface Part {
    text: string;
    code: boolean;
    /** It matches a word of the query. */
    match: boolean;
}

/** Splits a result's Markdown into its text, inline code and matches; a table row keeps only its cells. */
export function excerpt(markdown: string, query: string): Part[] {
    const content = markdown.startsWith("|")
        ? (markdown.trim().split("\n").at(-1) ?? "")
              .replace(/^\|\s*|\s*\|$/g, "")
              .replace(/\s+(?<!\\)\|\s+/g, " · ")
        : markdown;

    const words = query
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\s+/g, "|");

    const matcher = words ? new RegExp(`(${words})`, "gi") : null;

    // Splitting on a group keeps what it matched at every odd index.
    return content.split(/`([^`]+)`/).flatMap((chunk, index) => {
        const code = index % 2 === 1;

        const text = code
            ? chunk
            : chunk.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

        return (matcher ? text.split(matcher) : [text]).flatMap((part, position) =>
            part ? [{ text: part, code, match: position % 2 === 1 }] : [],
        );
    });
}
