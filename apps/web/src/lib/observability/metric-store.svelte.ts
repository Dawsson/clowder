import { browser } from "$app/environment";
import { client, queryClient } from "$lib/api/orpc";
import {
    seriesKey,
    unpackSeries,
    type ChartPoints,
    type MetricSeries,
    type ObservabilityRange,
    type PackedMetricSeries,
} from "@clowder/api/observability";

/** One series of one fetched window (a cluster's metric over a range at a point budget). */
export type StoredSeries = MetricSeries & { key: string; window: string };

export type MetricRequest = {
    clusterId: string;
    name: Parameters<typeof client.cluster.getObservabilityMetric>[0]["name"];
    range: ObservabilityRange;
    points?: ChartPoints;
    // Scopes per-container service metrics to these services.
    serviceIds?: string[];
};

/** What a fetch reports besides its series, which go to the store. */
export type MetricWindowState = {
    /** The window these figures and the stored series belong to; read the series by it. */
    window: string;
    start: number;
    end: number;
    step: number;
    status: "ok" | "no-routes" | "not-collecting";
};

/**
 * Every observability chart's series, kept in the browser like Grafana's data frames: pages fetch
 * only the newest samples and filter, sum and rank them here. Only the browser ever writes to it,
 * so a server render, shared between users, always sees it empty.
 *
 * Stored in plain Maps (unproxied) so summing thousands of samples doesn't pay Svelte proxy
 * overhead; `revision` notifies subscribers once per response.
 */
const byWindow = new Map<string, Map<string, StoredSeries>>();

let revision = $state(0);

export function windowKey(request: MetricRequest) {
    return JSON.stringify([slotKey(request), request.range]);
}

/** A chart's place on a page: its window without the range. */
function slotKey(request: MetricRequest) {
    return JSON.stringify([
        request.clusterId,
        request.name,
        request.points ?? 120,
        request.serviceIds ?? [],
    ]);
}

/** The last window each slot showed, kept on screen while another range loads. */
const lastShown = new Map<string, MetricWindowState>();

// Each stored window's step, which changes with the cluster's scrape interval.
const steps = new Map<string, number>();

/**
 * The writes that fold a fetched part of a window into the rows already stored for it. Samples
 * before the window's start fall out, the fetched ones replace whatever the store had from their
 * first timestamp on, and a series left with no samples is deleted. A `full` fetch carries every
 * series, so stored ones missing from it are deleted too.
 */
export function mergeWindow(
    stored: StoredSeries[],
    window: string,
    start: number,
    series: PackedMetricSeries[],
    full: boolean,
) {
    const from = start * 1000;
    const byKey = new Map(stored.map((row) => [row.key, row]));
    const upserts: StoredSeries[] = [];
    const fetched = new Set<string>();

    for (const packed of series) {
        const { points, ...labels } = unpackSeries(packed);
        const key = `${window}|${seriesKey(labels)}`;
        const fetchedFrom = packed.start * 1000;

        const kept = full
            ? []
            : (byKey.get(key)?.points ?? []).filter(
                  (point) => point.time >= from && point.time < fetchedFrom,
              );

        fetched.add(key);
        upserts.push({ ...labels, key, window, points: [...kept, ...points] });
    }

    const deletes: string[] = [];

    for (const row of stored) {
        if (fetched.has(row.key)) continue;
        const points = row.points.filter((point) => point.time >= from);

        if (full || points.every((point) => point.value === null)) deletes.push(row.key);
        else if (points.length !== row.points.length) upserts.push({ ...row, points });
    }

    return { upserts, deletes };
}

function rowsOf(window: string) {
    return [...(byWindow.get(window)?.values() ?? [])];
}

/** Seconds of the newest sample stored for a window, or undefined when it has none. */
function newest(window: string) {
    const times = rowsOf(window).flatMap((row) => {
        const last = row.points.at(-1);

        return last ? [last.time] : [];
    });

    return times.length ? Math.max(...times) / 1000 : undefined;
}

function apply(window: string, start: number, series: PackedMetricSeries[], full: boolean) {
    if (!browser) throw new Error("Metric series are only stored in the browser.");

    const rows = rowsOf(window);
    const { upserts, deletes } = mergeWindow(rows, window, start, series, full);

    let map = byWindow.get(window);

    if (!map && upserts.length > 0) {
        map = new Map();
        byWindow.set(window, map);
    }

    if (map) {
        for (const value of upserts) map.set(value.key, value);

        for (const key of deletes) map.delete(key);

        if (map.size === 0) byWindow.delete(window);
    }

    revision++;
}

function dropWindow(window: string) {
    steps.delete(window);

    for (const [slot, state] of lastShown) if (state.window === window) lastShown.delete(slot);

    if (byWindow.delete(window)) revision++;
}

const queryPrefix = "metric-series";

// A window's rows go when TanStack Query drops its query, so ranges nobody looks at stop taking memory.
if (browser)
    queryClient.getQueryCache().subscribe((event) => {
        const [prefix, window] = event.query.queryKey;

        if (event.type === "removed" && prefix === queryPrefix) dropWindow(String(window));
    });

/**
 * Query options that keep a window's series in the store. Each run asks only for what follows the
 * newest stored sample; the result describes the window, while its series are read with
 * useMetricSeries under `data.window`.
 */
export function metricQueryOptions(request: MetricRequest) {
    const window = windowKey(request);

    return {
        queryKey: [queryPrefix, window],
        queryFn: async (): Promise<MetricWindowState> => {
            const load = (after?: number) =>
                client.cluster.getObservabilityMetric({ ...request, after });

            let after = newest(window);
            let response = await load(after);

            // Samples stored at another step (the scrape interval changed) can't mix with the new ones.
            if (after !== undefined && response.step !== steps.get(window)) {
                after = undefined;
                response = await load();
            }

            const { series, start, end, step, status } = response;
            steps.set(window, step);

            apply(window, start, series, after === undefined);
            const state = { window, start, end, step, status };
            lastShown.set(slotKey(request), state);

            return state;
        },
        // A new range keeps the previous one on screen, read by its `window`, until its own lands, so
        // only a first load shows skeletons. (createQueries starts a new observer per key, so
        // keepPreviousData has nothing to keep.)
        placeholderData: () => lastShown.get(slotKey(request)),
    };
}

/** The stored series of these windows, by window, kept current as fetches land. */
export function useMetricSeries(windows: () => string[]) {
    const grouped = $derived.by(() => {
        void revision;
        const result = new Map<string, MetricSeries[]>();

        for (const window of windows()) {
            const rows = byWindow.get(window);

            if (rows && rows.size > 0) result.set(window, [...rows.values()]);
        }

        return result;
    });

    return {
        get current() {
            return grouped;
        },
    };
}
