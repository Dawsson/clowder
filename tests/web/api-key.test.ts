import { describe, expect, it } from "vite-plus/test";
import { extractApiKey } from "../../apps/web/src/lib/server/api-key";

describe("extractApiKey", () => {
    it("reads the x-api-key header", () => {
        expect(extractApiKey(new Headers({ "x-api-key": "clowder_abc" }))).toBe("clowder_abc");
        expect(extractApiKey(new Headers({ "x-api-key": "  clowder_abc  " }))).toBe("clowder_abc");
    });

    it("reads a Bearer token from the Authorization header", () => {
        expect(extractApiKey(new Headers({ authorization: "Bearer clowder_abc" }))).toBe(
            "clowder_abc",
        );
        expect(extractApiKey(new Headers({ authorization: "bearer clowder_abc" }))).toBe(
            "clowder_abc",
        );
        expect(extractApiKey(new Headers({ authorization: "  BEARER   clowder_abc  " }))).toBe(
            "clowder_abc",
        );
    });

    it("prefers x-api-key when both headers are present", () => {
        expect(
            extractApiKey(
                new Headers({
                    "x-api-key": "clowder_header",
                    authorization: "Bearer clowder_bearer",
                }),
            ),
        ).toBe("clowder_header");
    });

    it("falls back to Bearer when x-api-key is empty", () => {
        expect(
            extractApiKey(
                new Headers({
                    "x-api-key": "   ",
                    authorization: "Bearer clowder_bearer",
                }),
            ),
        ).toBe("clowder_bearer");
    });

    it("returns null for missing or non-Bearer credentials", () => {
        expect(extractApiKey(new Headers())).toBeNull();
        expect(extractApiKey(new Headers({ authorization: "Basic dXNlcjpwYXNz" }))).toBeNull();
        expect(extractApiKey(new Headers({ authorization: "Bearer" }))).toBeNull();
        expect(extractApiKey(new Headers({ authorization: "Bearer   " }))).toBeNull();
        expect(extractApiKey(new Headers({ authorization: "Bearer one two" }))).toBeNull();
    });
});
