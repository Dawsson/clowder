export function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

/** CSS's `cubic-bezier()` as a JS easing. */
export function createCubicBezier(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
): (progress: number) => number {
    const sampleX = (t: number) =>
        3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;

    const sampleY = (t: number) =>
        3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;

    return (progress: number) => {
        if (progress <= 0) return 0;

        if (progress >= 1) return 1;

        let low = 0;
        let high = 1;

        for (let i = 0; i < 20; i++) {
            const middle = (low + high) / 2;

            if (sampleX(middle) < progress) low = middle;
            else high = middle;
        }

        return sampleY((low + high) / 2);
    };
}

/** The width a panel shows when dragged below its minimum: it trails the pointer, ever more slowly. */
export function giveWidth(proposed: number, minimum: number): number {
    const pastMinimum = Math.max(0, minimum - proposed);

    return minimum / ((pastMinimum * 0.55) / minimum + 1);
}

export function roundToDevicePixel(value: number, pixelRatio: number): number {
    return Math.round(value * pixelRatio) / pixelRatio;
}
