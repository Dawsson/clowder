import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import * as v from "valibot";
import { RAILPACK_IMAGE, runBuild, secretsHash } from "./buildctl";
import type { Workspace } from "./ssh-setup";

// Go's field names: Railpack's log messages have no JSON tags.
const prepareInfo = v.object({
    success: v.boolean(),
    logs: v.nullish(v.array(v.object({ Level: v.string(), Msg: v.string() }))),
});

/**
 * The Dockerfile that runs `railpack prepare` on the builder. Railpack runs mise on the repository's
 * own config, which can run commands, so it runs where the repository's Dockerfiles would, never on
 * the worker. It always succeeds, so the info file can say why Railpack couldn't plan the app.
 * Build variables come in as a secret, which BuildKit leaves out of its cache key; their hash, a
 * no-op `:` command, puts them back.
 */
export function prepareDockerfile(env: Record<string, string>) {
    const secret = Object.keys(env).length > 0;

    return `FROM ${RAILPACK_IMAGE} AS prepare
RUN --mount=type=bind,target=/app,rw${secret ? " --mount=type=secret,id=env" : ""} \\
    : ${secretsHash(env)}; set --; \\
    ${secret ? 'while IFS= read -r line; do set -- "$@" --env "$line"; done < /run/secrets/env; ' : ""}\\
    mkdir /out && /railpack prepare /app "$@" --plan-out /out/railpack-plan.json --info-out /out/railpack-info.json > /out/railpack.log 2>&1 || true
FROM scratch
COPY --from=prepare /out /
`;
}

/**
 * Writes Railpack's plan for `context` to `directory`, with build variables as its `--env`. Throws
 * with Railpack's own reasons when it can't tell how to build the app.
 */
export async function prepareRailpack(
    workspace: Workspace,
    address: string,
    context: string,
    directory: string,
    env: Record<string, string>,
    log: (line: string) => void,
    signal: AbortSignal,
) {
    const dockerfile = join(directory, "prepare");
    const plan = join(directory, "plan");

    await mkdir(dockerfile, { recursive: true });
    await writeFile(join(dockerfile, "Dockerfile"), prepareDockerfile(env));

    // One `KEY=value` a line; shortcut: a value with a newline is cut there, read a file per key if one needs it.
    const lines = Object.entries(env).map(([key, value]) => `${key}=${value}\n`);

    await runBuild(
        workspace,
        address,
        [
            "--frontend=dockerfile.v0",
            `--local=context=${context}`,
            `--local=dockerfile=${dockerfile}`,
            ...(lines.length ? ["--secret=id=env,env=RAILPACK_PREPARE_ENV"] : []),
            `--output=type=local,dest=${plan}`,
        ],
        lines.length ? { RAILPACK_PREPARE_ENV: lines.join("") } : {},
        log,
        signal,
    );

    const output = await readFile(join(plan, "railpack.log"), "utf8").catch(() => "");

    for (const line of output.split("\n")) {
        const text = stripVTControlCharacters(line).trimEnd();

        if (text.trim()) log(text);
    }

    const info = v.safeParse(
        prepareInfo,
        await readFile(join(plan, "railpack-info.json"), "utf8")
            .then(JSON.parse)
            .catch(() => null),
    );

    if (!info.success)
        throw new Error("Railpack didn't plan the build. Its output is in the build log.");

    // Its warnings and suggestions are in the build log already.
    const errors = (info.output.logs ?? []).flatMap(({ Level, Msg }) =>
        Level === "error" ? [Msg] : [],
    );

    if (!info.output.success)
        throw new Error(
            errors.join("\n") ||
                "Railpack couldn't tell how to build this app. Add a Dockerfile, or a railpack.json.",
        );

    return plan;
}
