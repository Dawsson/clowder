export const SIDEBAR_MIN_WIDTH = 120;

export const SIDEBAR_MAX_WIDTH = 320;

export const SIDEBAR_COLLAPSE_WIDTH = SIDEBAR_MIN_WIDTH / 2;

export const SIDEBAR_MAIN_MIN_WIDTH = 140;

export const SIDEBAR_DEFAULT_WIDTH = 256;

// The inset sidebar's collapsed icon rail: the 48px icon width plus its 16px inset.
export const SIDEBAR_RAIL_WIDTH = 64;

export const SIDEBAR_HIT_FINE = 12;

export const SIDEBAR_HIT_COARSE = 24;

export const SIDEBAR_SNAP_EASING = createCubicBezier(0.32, 0.72, 0, 1);

export function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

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

// How far the edge trails the pointer below the minimum, as a negative offset from the minimum.
export function sidebarGiveWidth(proposed: number): number {
    const pastMinimum = SIDEBAR_MIN_WIDTH - proposed;

    if (pastMinimum <= 0) return 0;

    return -(1 - 1 / ((pastMinimum * 0.55) / SIDEBAR_MIN_WIDTH + 1)) * SIDEBAR_MIN_WIDTH;
}

export function roundToDevicePixel(value: number, pixelRatio: number): number {
    return Math.round(value * pixelRatio) / pixelRatio;
}

export function nextKeyboardWidth(
    chosen: number,
    collapsed: boolean,
    direction: -1 | 1,
    step: number,
) {
    if (collapsed) {
        if (direction < 0) return { collapsed: true, width: chosen };

        return { collapsed: false, width: SIDEBAR_MIN_WIDTH };
    }

    return {
        collapsed: false,
        width: clamp(chosen + direction * step, SIDEBAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH),
    };
}
