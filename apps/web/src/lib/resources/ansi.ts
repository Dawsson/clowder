/* eslint-disable no-control-regex -- Terminal escape sequences start with ESC (0x1b). */

export type AnsiSegment = { text: string; class: string; style: string };

// CSI (colours, cursor moves), OSC (titles, hyperlinks) and the two-byte escapes.
const escapes = /\x1b(?:\[([0-9;:?]*)[ -/]*([@-~])|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\-_])/gu;

// The 16 terminal colours, readable on light and dark backgrounds; full strings so Tailwind sees them.
const foregrounds = [
    "text-neutral-950 dark:text-neutral-500",
    "text-red-600 dark:text-red-400",
    "text-green-600 dark:text-green-400",
    "text-yellow-600 dark:text-yellow-400",
    "text-blue-600 dark:text-blue-400",
    "text-fuchsia-600 dark:text-fuchsia-400",
    "text-cyan-600 dark:text-cyan-400",
    "text-neutral-500 dark:text-neutral-200",
    "text-neutral-500",
    "text-red-500 dark:text-red-300",
    "text-green-500 dark:text-green-300",
    "text-yellow-500 dark:text-yellow-300",
    "text-blue-500 dark:text-blue-300",
    "text-fuchsia-500 dark:text-fuchsia-300",
    "text-cyan-500 dark:text-cyan-300",
    "text-neutral-400 dark:text-white",
];

const backgrounds = [
    "bg-neutral-900",
    "bg-red-600",
    "bg-green-600",
    "bg-yellow-500",
    "bg-blue-600",
    "bg-fuchsia-600",
    "bg-cyan-600",
    "bg-neutral-200",
    "bg-neutral-600",
    "bg-red-500",
    "bg-green-500",
    "bg-yellow-400",
    "bg-blue-500",
    "bg-fuchsia-500",
    "bg-cyan-500",
    "bg-white",
];

/** A colour as one of the 16 (an index), as CSS, or the default (null). */
type Color = { index: number } | { css: string } | null;

/** An extended colour after 38 or 48 (`5;n` or `2;r;g;b`), and how many codes it used. */
function extendedColor(codes: number[], at: number): [Color, number] {
    if (codes[at] === 2) {
        const [r = 0, g = 0, b = 0] = codes.slice(at + 1, at + 4);

        return [{ css: `rgb(${r} ${g} ${b})` }, 4];
    }

    if (codes[at] !== 5) return [null, 0];

    const n = codes[at + 1] ?? 0;

    if (n < 16) return [{ index: n }, 2];

    if (n >= 232) {
        const gray = 8 + (n - 232) * 10;

        return [{ css: `rgb(${gray} ${gray} ${gray})` }, 2];
    }

    const level = (value: number) => (value ? 55 + value * 40 : 0);
    const cube = n - 16;

    return [
        {
            css: `rgb(${level(Math.floor(cube / 36))} ${level(Math.floor(cube / 6) % 6)} ${level(cube % 6)})`,
        },
        2,
    ];
}

/** Text without its terminal escapes, for matching. */
export function stripAnsi(text: string) {
    return text.replace(escapes, "");
}

/** Splits text on its SGR escapes into styled runs; other escapes are dropped. */
export function ansiSegments(text: string): AnsiSegment[] {
    if (!text.includes("\x1b")) return [{ text, class: "", style: "" }];

    const segments: AnsiSegment[] = [];
    let fg: Color = null;
    let bg: Color = null;
    let bold = false;
    let dim = false;
    let italic = false;
    let underline = false;
    let strike = false;
    let from = 0;

    const push = (to: number) => {
        if (to <= from) return;

        segments.push({
            text: text.slice(from, to),
            // Empty strings for unset styles, squeezed out below.
            class: [
                fg && "index" in fg ? foregrounds[fg.index] : "",
                bg && "index" in bg ? backgrounds[bg.index] : "",
                bold ? "font-bold" : "",
                dim ? "opacity-60" : "",
                italic ? "italic" : "",
                underline ? "underline" : "",
                strike ? "line-through" : "",
            ]
                .join(" ")
                .trim()
                .replace(/\s+/gu, " "),
            style:
                (fg && "css" in fg ? `color: ${fg.css};` : "") +
                (bg && "css" in bg ? `background-color: ${bg.css};` : ""),
        });
    };

    for (const match of text.matchAll(escapes)) {
        push(match.index);
        from = match.index + match[0].length;

        if (match[2] !== "m") continue;

        const codes = (match[1] ?? "").split(/[;:]/u).map(Number);

        for (let at = 0; at < codes.length; at++) {
            const code = codes[at] ?? 0;

            if (code === 0) {
                [fg, bg, bold, dim, italic, underline, strike] = [
                    null,
                    null,
                    false,
                    false,
                    false,
                    false,
                    false,
                ];
            } else if (code === 1) bold = true;
            else if (code === 2) dim = true;
            else if (code === 3) italic = true;
            else if (code === 4) underline = true;
            else if (code === 9) strike = true;
            else if (code === 22) [bold, dim] = [false, false];
            else if (code === 23) italic = false;
            else if (code === 24) underline = false;
            else if (code === 29) strike = false;
            else if (code >= 30 && code <= 37) fg = { index: code - 30 };
            else if (code >= 90 && code <= 97) fg = { index: code - 82 };
            else if (code === 39) fg = null;
            else if (code >= 40 && code <= 47) bg = { index: code - 40 };
            else if (code >= 100 && code <= 107) bg = { index: code - 92 };
            else if (code === 49) bg = null;
            else if (code === 38 || code === 48) {
                const [color, used] = extendedColor(codes, at + 1);

                if (code === 38) fg = color;
                else bg = color;
                at += used;
            }
        }
    }

    push(text.length);

    return segments;
}
