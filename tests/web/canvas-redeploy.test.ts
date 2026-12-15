import { describe, expect, it } from "vite-plus/test";
import { deploysFromSpec } from "../../apps/web/src/lib/components/canvas/graph";

describe("deploysFromSpec", () => {
    it("offers redeploy only for resources deployed from a spec", () => {
        for (const type of ["compose", "database", "manifests"])
            expect(deploysFromSpec(type)).toBe(true);

        for (const type of ["sandbox", "bucket", "volume", null, undefined])
            expect(deploysFromSpec(type)).toBe(false);
    });
});
