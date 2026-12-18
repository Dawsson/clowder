import type { AppRouterClient } from "@clowder/api/routers/index";
import type { Handlers, Resource, Run } from "./backend";

// Capture builds only (scripts/capture-hero.mjs): what the live metrics page asks for before it is
// captured as markup. Every other build aliases this module to stubs/metrics-api.ts.

// How busy each service is: CPU in percent of a core, memory in bytes, network in bytes/s.
const load = new Map(
    Object.entries({
        storefront: { cpu: 9, memory: 182e6, network: 64e3 },
        postgresql: { cpu: 4, memory: 96e6, network: 22e3 },
    }),
);

type Load = { cpu: number; memory: number; network: number };

const levels = new Map<string, (item: Load) => number>(
    Object.entries({
        serviceCpu: (item: Load) => item.cpu,
        serviceMemory: (item: Load) => item.memory,
        serviceNetworkIn: (item: Load) => item.network,
        serviceNetworkOut: (item: Load) => item.network * 2.4,
    }),
);

export function observability(
    projectId: string,
    resources: Map<string, Resource>,
    runs: Map<string, Run>,
): Handlers<AppRouterClient["cluster"]> {
    /** The containers a deployed resource runs, as Uncloud reports them. */
    function containersOf(item: Resource) {
        const run = item.deploymentId ? runs.get(item.deploymentId) : undefined;

        if (!run || item.type === "bucket") return [];

        return Array.from({ length: item.replicas }, (_, index) => ({
            id: `${item.id}-${index}`,
            name: `${item.name}-${["k0qa", "m3xe", "t7pb"][index] ?? index}`,
            image: item.image,
            machineId: "fsn1",
            machineName: "fsn1",
            running: true,
            state: "running",
            health: "healthy",
            restarts: 0,
            oomKilled: false,
            startedAt: run.deployment.createdAt.toISOString(),
            memoryLimit: null,
            cpuLimit: null,
        }));
    }

    /** A metric over the last hour, one wobbling series per container, packed the way the API sends it. */
    function metric(name: string, serviceIds: string[]) {
        // The scrape interval clusters use: at 15s the stepped lines draw as smooth curves.
        const step = 15;
        const end = Math.floor(Date.now() / 1000 / step) * step;
        const start = end - 3600;
        const points = 3600 / step + 1;

        const wobble = (level: number, seed: number) =>
            Array.from({ length: points }, (_, index) => {
                const minute = (start + index * step) / 60;

                return (
                    level *
                    (1 +
                        Math.sin(minute / 9 + seed) * 0.12 +
                        Math.sin(minute / 3.5 + seed * 3) * 0.04)
                );
            });

        const machine = (value: number) => [
            {
                machineId: "fsn1",
                serviceId: "",
                container: "",
                start,
                step,
                values: Array.from({ length: points }, () => value),
            },
        ];

        if (name === "cores")
            return { start, end, step, series: machine(4), status: "ok" as const };

        if (name === "memoryTotal")
            return { start, end, step, series: machine(8 * 1024 ** 3), status: "ok" as const };

        const level = levels.get(name);

        const series = [...resources.values()].flatMap((item) =>
            serviceIds.includes(item.id) && level
                ? containersOf(item).map((container, index) => ({
                      machineId: "fsn1",
                      serviceId: item.id,
                      container: container.name,
                      start,
                      step,
                      values: wobble(
                          level(load.get(item.id) ?? { cpu: 2, memory: 64e6, network: 4e3 }),
                          item.id.length + index,
                      ),
                  }))
                : [],
        );

        return { start, end, step, series, status: "ok" as const };
    }

    return {
        getObservabilityServices: () =>
            [...resources.values()].flatMap((item) => {
                const containers = containersOf(item);

                return containers.length
                    ? [
                          {
                              id: item.id,
                              name: item.name,
                              resource: { projectId, resourceId: item.id, name: item.name },
                              icon: null,
                              containers,
                          },
                      ]
                    : [];
            }),
        getObservabilityMetric: (input) => metric(input.name, input.serviceIds ?? []),
    };
}
