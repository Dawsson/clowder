import { clamp, ditherMask, noise, spot, type Brightness } from "$lib/dither";

// <dither-field pattern="hero">: draws one of the site's dithered patterns as its own mask (landing.css
// and 404.astro give it its place, square size and color). 160 squares cover a 2560px window.

const digits = new Path2D(
    "M8 0H14V10H16V14H14V18H9V14H0V10ZM9 6L5 10H9Z" +
        "M26 0A8 9 0 0 1 26 18A8 9 0 0 1 26 0ZM26 4A3.5 5 0 0 0 26 14A3.5 5 0 0 0 26 4Z" +
        "M44 0H50V10H52V14H50V18H45V14H36V10ZM45 6L41 10H45Z",
);

const context = document.createElement("canvas").getContext("2d");

type Pattern = [columns: number, rows: number, brightness: Brightness, tones?: number[]];

/** Rises from the bottom, higher towards the sides. */
function rise(columns: number): Pattern {
    return [
        columns,
        30,
        (x, y) => {
            const side = clamp(Math.abs(x - (columns - 1) / 2) / (columns * 0.28));

            return (
                (y / 30) ** 1.7 * (0.5 + 0.65 * side ** 1.5) +
                0.34 * noise(x / 10, y / 7) * clamp(y / 8)
            );
        },
    ];
}

const patterns = new Map<string, Pattern>([
    // Behind the hero dashboard: brightest beside it (35 squares from the middle), gone below the
    // copy above it, before the next section and at the sides.
    [
        "hero",
        [
            160,
            48,
            (x, y) => {
                const side = Math.abs(x - 79.5);
                const above = 0.5 * spot(side / 62, (y - 9) / 9);
                const beside = 0.72 * spot((side - 42) / 17, (y - 17) / 13);

                return (
                    (above + beside + 0.34 * noise(x / 10, y / 8) - 0.05) *
                    clamp(y / 4) *
                    clamp((48 - y) / 12) *
                    clamp((80 - side) / 20)
                );
            },
        ],
    ],
    // The end of the page.
    ["rise", rise(160)],
    // Behind the phone menu.
    ["menu", rise(40)],
    // The header's bottom edge, in the page's color: solid squares, so the page shows between them.
    ["edge", [160, 4, (x, y) => 0.86 - y * 0.24 + 0.25 * noise(x / 7, 1), [0, 1]]],
    // The 404 page's number.
    [
        "404",
        [
            52,
            18,
            (x, y) =>
                context?.isPointInPath(digits, x + 0.5, y + 0.5, "evenodd")
                    ? 1 - (y / 18) * 0.8 + 0.4 * noise(x / 9, y / 9)
                    : 0,
        ],
    ],
    // A feature card's corner.
    [
        "corner",
        [
            76,
            32,
            (x, y) =>
                0.8 * spot(x / 33, y / 21) + 0.12 * spot(0, y / 14) + 0.35 * noise(x / 9, y / 9),
        ],
    ],
]);

class DitherField extends HTMLElement {
    connectedCallback() {
        const pattern = patterns.get(this.getAttribute("pattern") ?? "");

        if (pattern) this.style.maskImage = ditherMask(...pattern);
    }
}

customElements.define("dither-field", DitherField);
