import { expect, test } from "vite-plus/test";
import { excerpt } from "../../apps/site/src/lib/search-excerpt";

const text = (markdown: string, query = "") =>
    excerpt(markdown, query)
        .map((part) => part.text)
        .join("");

test("marks matches inside text and inline code", () => {
    expect(excerpt("Set `POSTGRES_USER` for postgres", "postgres")).toEqual([
        { text: "Set ", code: false, match: false },
        { text: "POSTGRES", code: true, match: true },
        { text: "_USER", code: true, match: false },
        { text: " for ", code: false, match: false },
        { text: "postgres", code: false, match: true },
    ]);
});

test("keeps a table row's cells and drops Markdown", () => {
    expect(text("| Key | Runs |\n| --- | --- |\n| `build` | in **the** build |")).toBe(
        "build · in the build",
    );
    expect(text("See [the guide](/docs) first")).toBe("See the guide first");
});

test("treats the query as text, not a pattern", () => {
    expect(excerpt("a (b", "(b").at(-1)).toEqual({ text: "(b", code: false, match: true });
});
