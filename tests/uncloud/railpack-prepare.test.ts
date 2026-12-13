import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { prepareDockerfile } from "../../packages/uncloud/src/railpack";

describe("prepareDockerfile", () => {
    it("hands Railpack each variable whole, newlines and quotes included", () => {
        const env = {
            RAILPACK_BUILD_CMD: "pnpm install\npnpm build",
            "IT'S": "a 'quoted' $HOME",
            EMPTY: "",
        };

        const dir = mkdtempSync(join(tmpdir(), "railpack-prepare-"));

        // The secrets BuildKit mounts; an empty value gets none.
        writeFileSync(join(dir, "env0"), env.RAILPACK_BUILD_CMD);
        writeFileSync(join(dir, "env1"), env["IT'S"]);

        // A stand-in Railpack that prints each argument on its own NUL-terminated line.
        writeFileSync(join(dir, "railpack"), '#!/bin/sh\nprintf "%s\\0" "$@"\n', { mode: 0o755 });

        const run = prepareDockerfile(env)
            .split("\n")
            .filter((line) => !line.startsWith("FROM") && !line.startsWith("COPY"))
            .join("\n")
            .replace(/^RUN [^\\]*\\\n/u, "")
            .replaceAll("/run/secrets/", `${dir}/`)
            .replace("/railpack prepare", `${dir}/railpack prepare`)
            .replaceAll("/out", `${dir}/out`)
            .replace("> " + `${dir}/out/railpack.log 2>&1 || true`, "");

        const args = execFileSync("sh", ["-c", run], { encoding: "utf8" }).split("\0");

        expect(args.slice(0, 8)).toEqual([
            "prepare",
            "/app",
            "--env",
            "RAILPACK_BUILD_CMD=pnpm install\npnpm build",
            "--env",
            "IT'S=a 'quoted' $HOME",
            "--env",
            "EMPTY=",
        ]);
    });
});
