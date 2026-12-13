import { expect, it } from "vite-plus/test";
import { ansiSegments, stripAnsi } from "../../apps/web/src/lib/resources/ansi";
import { classifyLog } from "../../apps/web/src/lib/resources/logs";

// Lines Astro and Vite print, colours and all.
const astro = "\x1b[2m21:30:24\x1b[22m \x1b[34m[types]\x1b[39m Generated \x1b[2m0ms\x1b[22m";

const vite =
    "\x1b[33m\x1b[1m21:30:25\x1b[22m \x1b[43m\x1b[30m WARN \x1b[39m\x1b[49m [vite] warning";

it("splits coloured output into styled runs", () => {
    expect(ansiSegments(astro)).toEqual([
        { text: "21:30:24", class: "opacity-60", style: "" },
        { text: " ", class: "", style: "" },
        { text: "[types]", class: "text-blue-600 dark:text-blue-400", style: "" },
        { text: " Generated ", class: "", style: "" },
        { text: "0ms", class: "opacity-60", style: "" },
    ]);
    expect(ansiSegments(vite)[2]).toEqual({
        text: " WARN ",
        class: "text-neutral-950 dark:text-neutral-500 bg-yellow-500",
        style: "",
    });
});

it("handles 256 and true colours, and drops other escapes", () => {
    expect(ansiSegments("\x1b[38;5;196mred\x1b[0m\x1b[48;2;1;2;3mbg\x1b[2K")).toEqual([
        { text: "red", class: "", style: "color: rgb(255 0 0);" },
        { text: "bg", class: "", style: "background-color: rgb(1 2 3);" },
    ]);
    expect(stripAnsi("\x1b]8;;https://x\x07link\x1b]8;;\x07 \x1b[1mbold\x1b[0m")).toBe("link bold");
    expect(ansiSegments("plain")).toEqual([{ text: "plain", class: "", style: "" }]);
});

it("reads the level through colours", () => {
    expect(classifyLog("\x1b[33mWARN\x1b[39m disk almost full")).toBe("warning");
});
