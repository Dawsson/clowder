import sharp from "sharp";
import { clamp, ditherPixels, noise } from "$lib/dither";
import type { SiteTemplate } from "@/lib/templates";

const size = 40;

/** A template's logo in squares, brightest at the top, as a mask for <dither-field pattern="logo">. */
export async function ditheredLogo({ logoPath }: SiteTemplate) {
    const pixels = await sharp(logoPath, { density: 300 })
        .resize(size, size, { fit: "contain", background: "#0000" })
        .ensureAlpha()
        .raw()
        .toBuffer();

    const at = (x: number, y: number) => [...pixels.subarray((y * size + x) * 4).subarray(0, 4)];

    const difference = (a: number[], b: number[]) =>
        Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

    // A logo on a solid tile would be a plain square, so only what stands out from the tile counts.
    const tile = at(3, 20);

    const onTile = [tile, at(36, 20), at(20, 3), at(20, 36)].every(
        (edge) => edge[3] > 200 && difference(edge, tile) < 48,
    );

    const alpha = (x: number, y: number) => at(x, y)[3] / 255;

    const mark = (x: number, y: number) => alpha(x, y) * clamp(difference(at(x, y), tile) / 200);

    const squares = Array.from({ length: size * size }, (_, i) => [i % size, Math.floor(i / size)]);
    const hasMark = squares.filter(([x, y]) => mark(x, y) > 0.45).length > 20;
    const opacity = onTile && hasMark ? mark : alpha;

    const light = (x: number, y: number) => {
        const [red, green, blue] = at(x, y);

        return 0.3 * red + 0.59 * green + 0.11 * blue;
    };

    const lights = squares
        .filter(([x, y]) => opacity(x, y) > 0.9)
        .map(([x, y]) => light(x, y))
        .sort((a, b) => a - b);

    const darkest = lights[Math.floor(lights.length * 0.03)] ?? 0;
    const range = (lights[Math.floor(lights.length * 0.97)] ?? 0) - darkest;

    // Darker colors get dimmer squares, or a logo drawn inside a disc would be a plain disc.
    const shade = (x: number, y: number) =>
        range > 60 ? 0.45 + 0.55 * clamp((light(x, y) - darkest) / range) : 1;

    const dithered = ditherPixels(size, size, (x, y) =>
        opacity(x, y) > 0.45
            ? (1.08 - (y / size) * 0.65 + 0.35 * noise(x / 8, y / 8)) * shade(x, y)
            : 0,
    );

    const png = await sharp(dithered, { raw: { width: size, height: size, channels: 4 } })
        .png()
        .toBuffer();

    return `mask-image: url(data:image/png;base64,${png.toString("base64")})`;
}
