import { expect, it } from "vite-plus/test";
import { socketClientAddress } from "../../apps/web/src/lib/server/client-address";

const headers = new Headers({
    "x-forwarded-for": "6.6.6.6, 203.0.113.9, 10.0.0.1",
    "cf-connecting-ip": "203.0.113.7",
});

it("uses the connection without a configured proxy header", () => {
    expect(socketClientAddress(headers, "10.0.0.2", { header: undefined, depth: 1 })).toBe(
        "10.0.0.2",
    );
});

it("counts trusted proxies from the right, so a client can't pick its address", () => {
    const read = (depth: number) =>
        socketClientAddress(headers, "10.0.0.2", { header: "X-Forwarded-For", depth });

    expect(read(1)).toBe("10.0.0.1");
    expect(read(2)).toBe("203.0.113.9");
    expect(read(4)).toBeUndefined();
});

it("reads any other header as is, and never falls back to the proxy's address", () => {
    const read = (header: string) => socketClientAddress(headers, "10.0.0.2", { header, depth: 1 });

    expect(read("cf-connecting-ip")).toBe("203.0.113.7");
    expect(read("x-real-ip")).toBeUndefined();
});
