// Ordered dithering: a few flat tones of one color, with squares that thin out between them. The
// landing page's backgrounds (apps/site/src/components/dither) and its social images are made of it.

/** How bright each square is, from 0 to 1; values outside are clamped. */
export type Brightness = (x: number, y: number) => number;

// How opaque each flat tone is, unless a pattern brings its own.
const defaultTones = [0, 0.1, 0.24, 0.5, 1];

// The 4×4 Bayer matrix: the order in which a block's squares step up to the next tone.
const bayer = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
];

export const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** A soft spot, 1 in the middle; a distance of 1 is about a third as bright. */
export const spot = (dx: number, dy: number) => Math.exp(-(dx ** 2 + dy ** 2));

function hash(x: number, y: number) {
    const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;

    return value - Math.floor(value);
}

/** Smooth noise between -0.5 and 0.5, so the tones don't follow perfect ellipses. */
export function noise(x: number, y: number) {
    const column = Math.floor(x);
    const row = Math.floor(y);
    const [u, v] = [x - column, y - row].map((t) => t * t * (3 - 2 * t));
    const top = hash(column, row) * (1 - u) + hash(column + 1, row) * u;
    const bottom = hash(column, row + 1) * (1 - u) + hash(column + 1, row + 1) * u;

    return top * (1 - v) + bottom * v - 0.5;
}

/** RGBA pixels, one per square, in `color` with the tones as alpha. */
export function ditherPixels(
    columns: number,
    rows: number,
    brightness: Brightness,
    color: [red: number, green: number, blue: number] = [0, 0, 0],
    tones = defaultTones,
) {
    const pixels = new Uint8ClampedArray(columns * rows * 4);

    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < columns; x++) {
            const level = clamp(brightness(x, y)) * (tones.length - 1);
            const step = level % 1 > (bayer[y % 4][x % 4] + 0.5) / 16 ? 1 : 0;

            pixels.set([...color, tones[Math.floor(level) + step] * 255], (y * columns + x) * 4);
        }
    }

    return pixels;
}

/** The pattern as a CSS mask image, so an element's background gives it its color. */
export function ditherMask(
    columns: number,
    rows: number,
    brightness: Brightness,
    tones?: number[],
) {
    const canvas = document.createElement("canvas");
    canvas.width = columns;
    canvas.height = rows;
    canvas
        .getContext("2d")
        ?.putImageData(
            new ImageData(ditherPixels(columns, rows, brightness, undefined, tones), columns, rows),
            0,
            0,
        );

    return `url(${canvas.toDataURL()})`;
}
