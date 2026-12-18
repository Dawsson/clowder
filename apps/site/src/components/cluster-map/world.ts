// The world's land as squares, on a Mercator projection from about 74° north to 54° south. Each row is a hex
// number with one bit per square. Made from Natural Earth's 1:50m land, which is in the public domain.

const land = [
    "000007fbbf80fff800000041fffffe3c000",
    "804000f89fc0fff800000061fffffffe000",
    "01f000fcdfe0fff800078003ffffffffc00",
    "03ff7efdcfe0fff0001fc00dffffffffff8",
    "87fffff9fce07fe0003ff07fffffffffffc",
    "c3fffffffdf8ff80003ffbffffffffffffc",
    "f3fffffffc7cff00003fffffffffffffffc",
    "f7fffffff8e87e0f007fefffffffffffffc",
    "27fffffffdf07c0e007bffffffffffffffc",
    "13ffffffc070780000ffffffffffffffffc",
    "07ffffffc190380001f7ffffffffffffff0",
    "07ffffff81e0380001f7ffffffffffffbe0",
    "01f1ffff81e8000001f3ffffffffffff300",
    "00e0ffffc1f800003177ffffffffffe0700",
    "00807fffe1fc000030f7ffffffffffc0700",
    "03003ffff9fc000038c7ffffffffffc0e00",
    "00003ffffffe000078fffffffffffff0600",
    "00000fffffff00007ffffffffffffff0400",
    "00000fffffff00001ffffffffffffff0000",
    "000007fffffb80000ffffffffffffff0000",
    "000007fffff980000fffffffffffffd0000",
    "000007fffffc00000ffffe7fffffffd0000",
    "000007ffffc000003fdf0e7fffffff98000",
    "000007ffffc000007caf6f3ffffffe30000",
    "000007ffff800000789fff3ffffffc30000",
    "000003ffff0000007827ff3ffffff620000",
    "000003ffff0000001f807fffffffe6e0000",
    "000001fffe0000003fc03fffffffe380000",
    "000000fffc0000007ffffffffffff000000",
    "0000007fa40000007ffffffffffff000000",
    "0000007f06000001ffffdfbfffffe000000",
    "0000002f00000001ffffffe1fffff000000",
    "0000000f07000003ffffeff0ffff8000000",
    "0000000730e00001ffffffe07c7d0000000",
    "00000003f0000001fffff7c0787c1000000",
    "0000000038000003ffffff00703e1000000",
    "0000000008600001fffffc00303e1800000",
    "000000000ffc0000ffffff8030040c00000",
    "0000000001fe0000ffffff0000104c00000",
    "0000000001ff800001fffe000038e000000",
    "0000000003ffc000007ffc000039f000000",
    "0000000003fff00000fff800001dd1c0000",
    "0000000003fffc00007ff000000cd2f9000",
    "0000000003ffff00003ff0000006003e000",
    "0000000001ffff00003ff00000003c16200",
    "0000000001fffe00003ff80000000110000",
    "0000000000fffc00003ff90000000790000",
    "00000000007ffc00007ff30000000fd8044",
    "00000000003ffc00003fe30000001ffc000",
    "00000000003ff800003fe30000007ffe080",
    "00000000003ff000003fe2000000fffe000",
    "00000000003fe000001fc0000000ffff000",
    "00000000003fc000001f800000007fff000",
    "00000000007fc000000f800000007fff000",
];

export const columns = 138;

export const rows = land.length;

export function isLand(x: number, y: number) {
    const digit = land[y]?.[x >> 2];

    return digit !== undefined && (parseInt(digit, 16) & (8 >> (x % 4))) > 0;
}

/** The land square closest to a point. */
export function nearestLand(x: number, y: number) {
    let nearest = { x: 0, y: 0, distance: Infinity };

    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            const distance = Math.hypot(column - x, row - y);

            if (distance < nearest.distance && isLand(column, row))
                nearest = { x: column, y: row, distance };
        }
    }

    return nearest;
}
