import { createDb } from "@clowder/db";
import { createRouterClient } from "@orpc/server";
import { sql } from "drizzle-orm";
import { writeFileSync } from "node:fs";
import { it } from "vite-plus/test";
import { appRouter } from "../packages/api/src/routers";
import {
    classifyLog,
    isHealthCheck,
    logActivity,
    logEntryKey,
    stripLogPrefix,
} from "../apps/web/src/lib/resources/logs";

const ORG = "1orj1ZIk6WNunLGVIUMaX24wBDnfd8V0";
const OUT = "/tmp/claude-1000/s/462896229994/scratchpad/bench/results.json";

type Row = { cluster: string; project: string; name: string; projectId: string; resourceId: string };

const percentile = (values: number[], p: number) => {
    const sorted = values.toSorted((a, b) => a - b);

    return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]! : NaN;
};

const stats = (values: number[]) => ({
    n: values.length,
    p50: Math.round(percentile(values, 50)),
    p95: Math.round(percentile(values, 95)),
    max: Math.round(Math.max(...values)),
});

async function timed<T>(work: () => Promise<T>) {
    const start = performance.now();

    try {
        const value = await work();

        return { ms: performance.now() - start, value, error: "" };
    } catch (error) {
        return {
            ms: performance.now() - start,
            value: null,
            error: error instanceof Error ? `${error.message} ${error.cause instanceof Error ? error.cause.message : ""}`.slice(0, 300) : String(error),
        };
    }
}

it("benchmarks resource logs against the real clusters", { timeout: 1_800_000 }, async () => {
    const db = createDb({ DATABASE_URL: process.env.DATABASE_URL! });
    const report: Record<string, unknown> = {};
    const log = (section: string, value: unknown) => {
        report[section] = value;
        writeFileSync(OUT, JSON.stringify(report, null, 2));
        console.log(`\n=== ${section}\n${JSON.stringify(value, null, 1)}`);
    };

    const sessionRows = await db.execute(
        sql`select s.id, s.token, s.user_id from session s join member m on m.user_id = s.user_id where m.organization_id = ${ORG} and s.expires_at > now() order by s.updated_at desc limit 1`,
    );

    const row = sessionRows.rows[0] as { id: string; token: string; user_id: string };

    const client = createRouterClient(appRouter, {
        context: {
            db,
            // safety: the log procedures only read these session fields.
            session: {
                user: { id: row.user_id },
                session: { id: row.id, token: row.token, activeOrganizationId: ORG },
            } as never,
            apiKey: null,
        },
    });

    const resources = (
        await db.execute(
            sql`select c.name as cluster, p.name as project, r.name, p.id as "projectId", r.id as "resourceId" from resources r join projects p on p.id = r.project_id join clusters c on c.id = p.cluster_id where c.organization_id = ${ORG} and r.type <> 'bucket' and p.is_internal is not true order by c.name, p.name, r.name`,
        )
    ).rows as Row[];

    // 1. Service discovery for every resource, three passes.
    const services = new Map<string, { ids: string[]; history: boolean }>();
    const discovery: Record<string, number[]> = {};
    const discoveryErrors: Record<string, string> = {};

    for (let pass = 0; pass < 3; pass++)
        for (const resource of resources) {
            const result = await timed(() =>
                client.resources.listLogServices({ projectId: resource.projectId, resourceId: resource.resourceId }),
            );

            (discovery[resource.cluster] ??= []).push(result.ms);

            if (result.error) discoveryErrors[`${resource.cluster}/${resource.project}/${resource.name}`] = result.error;
            else
                services.set(resource.resourceId, {
                    ids: result.value!.services.slice(0, 20).map((service) => service.id),
                    history: result.value!.historyAvailable,
                });
        }

    log("1. listLogServices (ms, 3 passes over every resource)", {
        resources: resources.length,
        perCluster: Object.fromEntries(Object.entries(discovery).map(([key, values]) => [key, stats(values)])),
        withoutServices: resources
            .filter((resource) => !services.get(resource.resourceId)?.ids.length)
            .map((resource) => `${resource.cluster}/${resource.project}/${resource.name}`),
        errors: discoveryErrors,
    });

    // 2. Stored search: first page per window, three runs each, across every resource with history.
    const searchable = resources.filter((resource) => services.get(resource.resourceId)?.history && services.get(resource.resourceId)?.ids.length);
    const windows = { "15m": 0.25, "1h": 1, "24h": 24, "7d": 168 };
    const firstPage: Record<string, Record<string, number[]>> = {};
    const lineCounts: Record<string, Record<string, number>> = {};
    const searchErrors: Record<string, string> = {};
    const samples: string[] = [];

    for (const resource of searchable) {
        const serviceIds = services.get(resource.resourceId)!.ids;

        for (const [label, hours] of Object.entries(windows))
            for (let run = 0; run < 3; run++) {
                const end = new Date();

                const result = await timed(() =>
                    client.resources.searchLogs({
                        projectId: resource.projectId,
                        resourceId: resource.resourceId,
                        serviceIds,
                        start: new Date(end.getTime() - hours * 3_600_000).toISOString(),
                        end: end.toISOString(),
                        query: "",
                    }),
                );

                if (result.error) {
                    searchErrors[`${resource.cluster}/${resource.name} ${label}`] = result.error;
                    continue;
                }

                ((firstPage[resource.cluster] ??= {})[label] ??= []).push(result.ms);
                (lineCounts[`${resource.cluster}/${resource.project}/${resource.name}`] ??= {})[label] = result.value!.logs.length;

                if (label === "24h" && run === 0) samples.push(...result.value!.logs.map((entry) => entry.message));
            }
    }

    log("2. searchLogs first page (ms) by cluster and window", {
        searchable: searchable.length,
        latency: Object.fromEntries(
            Object.entries(firstPage).map(([cluster, byWindow]) => [
                cluster,
                Object.fromEntries(Object.entries(byWindow).map(([label, values]) => [label, stats(values)])),
            ]),
        ),
        errors: searchErrors,
    });

    // 3. Deep pagination on the five busiest resources over 24h and 7d, up to 25 pages each.
    const busiest = searchable
        .toSorted(
            (a, b) =>
                (lineCounts[`${b.cluster}/${b.project}/${b.name}`]?.["1h"] ?? 0) -
                (lineCounts[`${a.cluster}/${a.project}/${a.name}`]?.["1h"] ?? 0),
        )
        .slice(0, 5);

    const pagination: Record<string, unknown> = {};

    for (const resource of busiest)
        for (const [label, hours] of [["24h", 24], ["7d", 168]] as const) {
            const end = new Date();
            const start = new Date(end.getTime() - hours * 3_600_000);
            const pages: number[] = [];
            let lines = 0;
            let cursor: string | undefined;
            let error = "";

            for (let page = 0; page < 25; page++) {
                const result = await timed(() =>
                    client.resources.searchLogs({
                        projectId: resource.projectId,
                        resourceId: resource.resourceId,
                        serviceIds: services.get(resource.resourceId)!.ids,
                        start: start.toISOString(),
                        end: end.toISOString(),
                        query: "",
                        cursor,
                    }),
                );

                if (result.error) {
                    error = result.error;
                    break;
                }

                pages.push(result.ms);
                lines += result.value!.logs.length;
                cursor = result.value!.nextCursor ?? undefined;

                if (!cursor) break;
            }

            pagination[`${resource.cluster}/${resource.project}/${resource.name} ${label}`] = {
                pages: pages.length,
                lines,
                exhausted: !cursor,
                pageMs: stats(pages),
                firstPage: Math.round(pages[0] ?? NaN),
                lastPage: Math.round(pages.at(-1) ?? NaN),
                totalMs: Math.round(pages.reduce((sum, value) => sum + value, 0)),
                error,
            };
        }

    log("3. Pagination (busiest five, up to 25 pages of ~200)", pagination);

    // 4. Server-side text search over 24h and 7d.
    const textSearch: Record<string, unknown> = {};

    for (const resource of busiest)
        for (const query of ["error", "GET /", "zzzz-no-match-zzzz"])
            for (const [label, hours] of [["24h", 24], ["7d", 168]] as const) {
                const end = new Date();

                const result = await timed(() =>
                    client.resources.searchLogs({
                        projectId: resource.projectId,
                        resourceId: resource.resourceId,
                        serviceIds: services.get(resource.resourceId)!.ids,
                        start: new Date(end.getTime() - hours * 3_600_000).toISOString(),
                        end: end.toISOString(),
                        query,
                    }),
                );

                textSearch[`${resource.name} "${query}" ${label}`] = result.error || `${result.value!.logs.length} lines in ${Math.round(result.ms)}ms`;
            }

    log("4. Text search (first page)", textSearch);

    // 5. Ten concurrent live streams (the page's cap) for 20 seconds, then every k3s resource alone.
    const liveRun = async (group: Row[], seconds: number) => {
        const controller = new AbortController();
        const started = performance.now();
        const timer = setTimeout(() => controller.abort(), seconds * 1000);

        const perStream = await Promise.all(
            group.map(async (resource) => {
                let first = -1;
                let lines = 0;
                let batches = 0;
                const statuses = new Set<string>();
                let error = "";

                try {
                    const stream = await client.resources.streamLogs(
                        { projectId: resource.projectId, resourceId: resource.resourceId },
                        { signal: controller.signal },
                    );

                    for await (const event of stream) {
                        if (event.type === "logs") {
                            if (first < 0) first = performance.now() - started;
                            lines += event.logs.length;
                            batches++;
                        }

                        if (event.type === "status")
                            statuses.add(`${event.state}${event.message ? `: ${event.message.slice(0, 120)}` : ""}`);
                    }
                } catch (caught) {
                    if (!controller.signal.aborted) error = caught instanceof Error ? caught.message.slice(0, 200) : String(caught);
                }

                return {
                    resource: `${resource.cluster}/${resource.project}/${resource.name}`,
                    firstLinesMs: first < 0 ? null : Math.round(first),
                    lines,
                    batches,
                    linesPerSecond: Math.round(lines / seconds),
                    statuses: [...statuses],
                    error,
                };
            }),
        );

        clearTimeout(timer);

        return {
            streams: perStream.length,
            firstLines: stats(perStream.flatMap((stream) => (stream.firstLinesMs === null ? [] : [stream.firstLinesMs]))),
            totalLines: perStream.reduce((sum, stream) => sum + stream.lines, 0),
            perStream,
        };
    };

    const appaBusy = busiest.filter((resource) => resource.cluster === "Appa");
    const appaTen = [
        ...appaBusy,
        ...resources.filter((resource) => resource.cluster === "Appa" && !appaBusy.includes(resource)),
    ].slice(0, 10);

    log("5a. Live: 10 concurrent Appa streams, 20s", await liveRun(appaTen, 20));
    log("5b. Live: k3s resources, 15s", await liveRun(resources.filter((resource) => resource.cluster !== "Appa"), 15));

    // 6. Browser hot path on real lines: decorate (classify + key), merge-sort, filter, histogram.
    const pool = samples.length ? samples : ["GET / 200"];
    const client6: Record<string, unknown> = {};

    for (const size of [1_000, 10_000, 100_000, 1_000_000]) {
        const raw = Array.from({ length: size }, (_, index) => ({
            timestamp: new Date(Date.now() - (size - index) * 10).toISOString(),
            serviceId: `svc-${index % 10}`,
            serviceName: "web",
            message: pool[index % pool.length]!,
            machine: "m",
            container: "c",
            stream: "stdout",
        }));

        const time = (work: () => void) => {
            const start = performance.now();
            work();

            return Math.round((performance.now() - start) * 10) / 10;
        };

        let decorated: { time: number; level: ReturnType<typeof classifyLog>; message: string; key: string }[] = [];
        const decorate = time(() => {
            decorated = raw.map((entry, index) => ({
                ...entry,
                id: index,
                key: logEntryKey(entry),
                time: Date.parse(entry.timestamp),
                level: classifyLog(entry.message),
            }));
        });
        const classifyOnly = time(() => raw.forEach((entry) => classifyLog(entry.message)));
        const merge = time(() => decorated.toSorted((a, b) => a.time - b.time));
        const filter = time(() =>
            decorated.filter((entry) => entry.message.toLowerCase().includes("error") && !isHealthCheck(entry.message)),
        );
        const activity = time(() => logActivity(decorated, decorated[0]!.time, decorated.at(-1)!.time));
        const strip = time(() => decorated.slice(0, 200).forEach((entry) => stripLogPrefix(entry.message)));

        client6[`${size.toLocaleString()} lines`] = {
            "decorate (classify+key+parse) ms": decorate,
            "classify only ms": classifyOnly,
            "merge sort ms": merge,
            "search + health filter ms": filter,
            "histogram ms": activity,
            "strip 200 visible ms": strip,
        };
    }

    log("6. Client hot path on real messages", { sampleMessages: pool.length, ...client6 });

    await db.$client.end();
});
