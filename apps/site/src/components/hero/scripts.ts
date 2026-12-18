import type { Resource } from "./backend";

// What a worker streams while it deploys each kind of resource, in the formats the dashboard's
// deployment timeline parses (apps/web/src/lib/deployments/steps.ts): BuildKit's plain progress,
// the deployment plan, image pulls and container progress. `at` is seconds into the deployment.

export type ScriptLine = { at: number; text: string; event?: string };

export const machine = "fsn1";

/** The containers a deployment of `replicas` replicas of `name` runs. */
export const containerNames = (name: string, replicas: number) =>
    Array.from({ length: replicas }, (_, index) => `${name}-${["k0qa", "m3xe", "t7pb"][index]}`);

function rollout(name: string, image: string, from: number, replicas: number): ScriptLine[] {
    const containers = containerNames(name, replicas);

    return [
        { at: from, text: `Deployment plan: ${replicas} operation(s).`, event: "plan" },
        ...containers.map(() => ({
            at: from,
            text: `run container ${name} ${image} ${machine}`,
            event: "plan",
        })),
        ...containers.flatMap((container, index) => {
            const at = from + 0.1 + index * 0.15;

            return [
                { at, text: `Container ${container} on ${machine} | Creating`, event: "progress" },
                {
                    at: at + 0.1,
                    text: `Container ${container} on ${machine} | Created`,
                    event: "progress",
                },
                {
                    at: at + 0.15,
                    text: `Container ${container} on ${machine} | Starting`,
                    event: "progress",
                },
                {
                    at: at + 0.25,
                    text: `Container ${container} on ${machine} | Started`,
                    event: "progress",
                },
                {
                    at: at + 0.3,
                    text: `Container ${container} on ${machine} | Monitoring (0.5s)`,
                    event: "progress",
                },
                {
                    at: at + 1.3,
                    text: `Container ${container} on ${machine} | Healthy`,
                    event: "progress",
                },
            ];
        }),
        { at: from + 1.2 + (replicas - 1) * 0.15, text: "deployed", event: "complete" },
    ];
}

function build(name: string, first: boolean): ScriptLine[] {
    // A redeploy finds every layer in BuildKit's cache.
    const install = first ? 0.6 : 0;
    const compile = first ? 0.4 : 0;

    return [
        { at: 0.2, text: `Building ${name} on ${machine}.`, event: "step" },
        { at: 0.3, text: "#1 [internal] load build definition from Dockerfile", event: "build" },
        { at: 0.4, text: "#5 [build 1/5] FROM docker.io/library/node:24-alpine", event: "build" },
        { at: 0.45, text: "#5 CACHED", event: "build" },
        { at: 0.5, text: "#6 [build 2/5] WORKDIR /app", event: "build" },
        { at: 0.55, text: "#6 CACHED", event: "build" },
        { at: 0.6, text: "#7 [build 3/5] COPY package.json pnpm-lock.yaml ./", event: "build" },
        { at: 0.7, text: first ? "#7 DONE 0.1s" : "#7 CACHED", event: "build" },
        { at: 0.75, text: "#8 [build 4/5] RUN pnpm install --frozen-lockfile", event: "build" },
        {
            at: 0.8 + install,
            text: first ? `#8 DONE ${install * pace}s` : "#8 CACHED",
            event: "build",
        },
        { at: 0.85 + install, text: "#9 [build 5/5] RUN pnpm build", event: "build" },
        {
            at: 0.9 + install + compile,
            text: first ? `#9 DONE ${compile * pace}s` : "#9 CACHED",
            event: "build",
        },
        {
            at: 1 + install + compile,
            text: `Built ${name} as clowder.internal/shop/${name}:3f9c2e1.`,
            event: "step",
        },
    ];
}

function pull(image: string): ScriptLine[] {
    const layers = ["4f4fb700ef54", "a2318d6c47ec", "c7d8e9f0a1b2"];
    const sizes = [3_642_000, 18_220_000, 41_900_000];

    return [
        ...layers.flatMap((layer, index) => [
            {
                at: 0.2 + index * 0.05,
                text: `Image ${image} on ${machine} | ${layer} on ${machine} | Downloading [${Math.round(sizes[index]! * 0.3)}/${sizes[index]}]`,
                event: "progress",
            },
            {
                at: 0.4 + index * 0.1,
                text: `Image ${image} on ${machine} | ${layer} on ${machine} | Downloading [${Math.round(sizes[index]! * 0.8)}/${sizes[index]}]`,
                event: "progress",
            },
            {
                at: 0.6 + index * 0.1,
                text: `Image ${image} on ${machine} | ${layer} on ${machine} | Pull complete`,
                event: "progress",
            },
        ]),
        { at: 0.9, text: `Image ${image} on ${machine} | Pulled`, event: "progress" },
    ].sort((a, b) => a.at - b.at);
}

// The hero plays deployments at twice the speed the lines above are written at: waiting is the dull part.
const pace = 0.5;

/** The lines a deployment of `resource` streams, from queued to deployed. */
export function scriptFor(resource: Resource): ScriptLine[] {
    // tick() walks the script by position, so it has to be in time order.
    return lines(resource)
        .map((line) => ({ ...line, at: line.at * pace }))
        .sort((a, b) => a.at - b.at);
}

function lines(resource: Resource): ScriptLine[] {
    const queued = { at: 0, text: "Resource deployment queued. Saved Compose snapshot captured." };

    if (resource.type === "bucket")
        return [
            queued,
            { at: 0.5, text: `Created bucket ${resource.name}.`, event: "step" },
            { at: 0.8, text: "deployed", event: "complete" },
        ];

    if (resource.git) {
        const first = resource.isNew;
        const steps = build(resource.name, first);
        const built = steps.at(-1)!.at + 0.1;

        return [
            queued,
            ...steps,
            ...rollout(
                resource.name,
                `clowder.internal/shop/${resource.name}:3f9c2e1`,
                built,
                resource.replicas,
            ),
        ];
    }

    const steps = resource.isNew ? pull(resource.image) : [];

    return [
        queued,
        ...steps,
        ...rollout(resource.name, resource.image, steps.length ? 1 : 0.2, resource.replicas),
    ];
}
