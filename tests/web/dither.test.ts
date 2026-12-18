import { describe, expect, it } from "vite-plus/test";
import { ditherPixels } from "$lib/dither";

function alphas(brightness: number) {
    return [...ditherPixels(4, 4, () => brightness)].filter((_, index) => index % 4 === 3);
}

describe("ditherPixels", () => {
    it("clamps to empty and solid", () => {
        expect(new Set(alphas(-1))).toEqual(new Set([0]));
        expect(new Set(alphas(2))).toEqual(new Set([255]));
    });

    it("draws only solid squares with two tones", () => {
        const pixels = ditherPixels(4, 4, () => 0.5, undefined, [0, 1]);

        expect([...pixels].filter((value) => value === 255)).toHaveLength(8);
        expect(new Set(pixels)).toEqual(new Set([0, 255]));
    });

    it("mixes the two nearest tones by how far the brightness is between them", () => {
        // Halfway between the last two tones: half the block's squares are solid.
        const block = alphas(0.875);

        expect(block.filter((alpha) => alpha === 255)).toHaveLength(8);
        expect(new Set(block).size).toBe(2);
    });
});
