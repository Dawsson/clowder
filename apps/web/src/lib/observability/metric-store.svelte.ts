import { browser } from "$app/environment";
import { client, queryClient } from "$lib/api/orpc";
import {
    metricWindow,
    seriesKey,
    unpackSeries,
    type ChartPoints,
    type MetricSeries,
    type ObservabilityRange,
    type PackedMetricSeries,
} from "@clowder/api/observability";
import { createCollection, inArray, useLiveQuery } from "@tanstack/svelte-db";

/** One series of one fetched slot (a cluster's metric for a point budget and service scope). */
export type StoredSeries = MetricSeries & { key: string; slot: string };

export type MetricRequest = {
    clusterId: string;
    name: Parameters<typeof client.cluster.getObservabilityMetric>[0]["name"];
    range: ObservabilityRange;
    /** Seconds between scrapes on the cluster; lets a custom subrange reuse the stored grid. */
    interval?: number;
    points?: ChartPoints;
    // Scopes per-container service metrics to these services.
    serviceIds?: string[];
};

/** What a fetch reports besides its series, which go to the store. */
export type MetricWindowState = {
    /** The slot these figures and the stored series belong to; read the series by it. */
    slot: string;
    start: number;
    end: number;
    step: number;
    status: "ok" | "no-routes" | "not-collecting";
};

/** What the store knows about a slot's currently loaded coverage. */
export type SlotState = MetricWindowState & {
    /** The range this coverage was fetched for. */
    range: string;
    /** Ranges sliced from this coverage; a refetch of one of those must hit the network. */
    local: Set<string>;
    updatedAt: number;
};

type Sync = {
    begin: () => void;
    write: (
        message:
            | { type: "insert" | "update"; value: StoredSeries }
            | { type: "delete"; key: string },
    ) => void;
    commit: () => void;
};

let sync: Sync | undefined;

/**
 * Every observability chart's series, kept in the browser like Grafana's data frames: pages fetch
 * only the newest samples and filter, sum and rank them here. Only the browser ever writes to it,
 * so a server render, shared between users, always sees it empty.
 */
export const metricSeries = createCollection<StoredSeries, string>({
    id: "metric-series",
    getKey: (row) => row.key,
    // Rows leave with their slot (see below), never on their own.
    gcTime: 0,
    startSync: true,
    sync: {
        sync: (params) => {
            sync = params;
            params.markReady();
        },
    },
});

/** A chart's place on a page: its window without the range. */
export function slotKey(request: MetricRequest) {
    return JSON.stringify([
        request.clusterId,
        request.name,
        request.points ?? 120,
        request.serviceIds ?? [],
    ]);
}

function rangeKey(range: ObservabilityRange) {
    return range instanceof Object ? JSON.stringify([range.from, range.to]) : range;
}

const queryPrefix = "metric-series";

/** The last window each slot showed, kept on screen while another range loads. */
const lastShown = new Map<string, MetricWindowState>();

const slots = new Map<string, SlotState>();

const latestRequest = new Map<string, number>();

let requestSequence = 0;

const MAX_SLOTS = 64;

/** At least this many stored samples make a coarser stored grid good enough for an instant slice. */
const MIN_SLICED_SAMPLES = 8;

/**
 * The writes that fold a fetched part of a slot into the rows already stored for it. Samples
 * before the window's start fall out, the fetched ones replace whatever the store had from their
 * first timestamp on, and a series left with no samples is deleted. A `full` fetch carries every
 * series, so stored ones missing from it are deleted too.
 */
export function mergeWindow(
    stored: StoredSeries[],
    slot: string,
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
        const key = `${slot}|${seriesKey(labels)}`;
        const fetchedFrom = packed.start * 1000;

        const kept = full
            ? []
            : (byKey.get(key)?.points ?? []).filter(
                  (point) => point.time >= from && point.time < fetchedFrom,
              );

        fetched.add(key);
        upserts.push({ ...labels, key, slot, points: [...kept, ...points] });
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

function rowsOf(slot: string) {
    return metricSeries.toArray.filter((row) => row.slot === slot);
}

/** Seconds of the newest sample stored for a slot, or undefined when it has none. */
function newest(slot: string) {
    const times = rowsOf(slot).flatMap((row) => {
        const last = row.points.at(-1);

        return last ? [last.time] : [];
    });

    return times.length ? Math.max(...times) / 1000 : undefined;
}

function apply(slot: string, start: number, series: PackedMetricSeries[], full: boolean) {
    if (!browser || !sync) throw new Error("Metric series are only stored in the browser.");

    const rows = rowsOf(slot);
    const { upserts, deletes } = mergeWindow(rows, slot, start, series, full);
    const existing = new Set(rows.map((row) => row.key));

    // One transaction per response, so live queries recompute once.
    sync.begin();

    for (const value of upserts)
        sync.write({ type: existing.has(value.key) ? "update" : "insert", value });

    for (const key of deletes) sync.write({ type: "delete", key });
    sync.commit();
}

function dropSlot(slot: string) {
    slots.delete(slot);
    lastShown.delete(slot);
    const rows = rowsOf(slot);

    if (!sync || !rows.length) return;
    sync.begin();

    for (const row of rows) sync.write({ type: "delete", key: row.key });
    sync.commit();
}

function slotActive(slot: string) {
    return queryClient
        .getQueryCache()
        .findAll({ queryKey: [queryPrefix, slot] })
        .some((query) => query.getObserversCount() > 0 || query.state.fetchStatus === "fetching");
}

function rememberSlot(slot: string, state: SlotState) {
    slots.set(slot, state);

    if (slots.size <= MAX_SLOTS) return;

    const oldest = [...slots.entries()]
        .filter(([key]) => key !== slot && !slotActive(key))
        .sort(([, a], [, b]) => a.updatedAt - b.updatedAt)[0];

    if (oldest) dropSlot(oldest[0]);
}

/**
 * Whether a custom range can be drawn from what this slot already has. Returns the window state
 * for a local slice, or null when the range is outside coverage or the stored grid is too coarse.
 */
export function sliceWindow(
    request: MetricRequest,
    slot: SlotState | undefined,
    nowSeconds = Date.now() / 1000,
): MetricWindowState | null {
    if (!slot || !(request.range instanceof Object) || !request.interval) return null;

    const key = rangeKey(request.range);

    if (slot.local.has(key)) return null;

    const to = Math.min(nowSeconds, request.range.to);
    const span = Math.max(60, to - request.range.from);

    if (to < request.range.from) return null;

    if (request.range.from < slot.start || to > slot.end + (request.interval ?? 0)) return null;

    const target = metricWindow(request.range, request.interval, request.points ?? 120, nowSeconds);

    const samples = Math.floor(span / slot.step) + 1;

    if (slot.step > target.step && samples < MIN_SLICED_SAMPLES) return null;

    const end = Math.floor(to / slot.step) * slot.step;
    const start = end - Math.ceil(span / slot.step) * slot.step;
    const latest = Math.floor(to / request.interval) * request.interval;

    return {
        slot: slot.slot,
        start,
        end: latest,
        step: slot.step,
        status: slot.status,
    };
}

// A slot's rows go when TanStack Query drops every range query for it, so pages don't leak memory.
if (browser)
    queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== "removed") return;

        const [prefix, slot] = event.query.queryKey;

        if (prefix !== queryPrefix) return;

        const remaining = queryClient.getQueryCache().findAll({ queryKey: [queryPrefix, slot] });

        if (!remaining.length) dropSlot(String(slot));
    });

/**
 * Query options that keep a slot's series in the store. A new custom range covered by the stored
 * grid is sliced locally instead of fetched; otherwise each run asks only for what follows the
 * newest stored sample. The result describes the range, while its series are read with
 * useMetricSeries under `data.slot`.
 */
export function metricQueryOptions(request: MetricRequest) {
    const slot = slotKey(request);
    const key = rangeKey(request.range);

    return {
        queryKey: [queryPrefix, slot, key],
        gcTime: 60_000,
        queryFn: async (): Promise<MetricWindowState> => {
            const requestId = ++requestSequence;

            latestRequest.set(slot, requestId);

            const current = slots.get(slot);
            const local = sliceWindow(request, current);

            if (local && current) {
                current.local.add(key);
                current.updatedAt = Date.now();
                lastShown.set(slot, local);

                return local;
            }

            const stored = slots.get(slot);
            const sameRange = stored?.range === key;

            const load = (after?: number) =>
                client.cluster.getObservabilityMetric({
                    ...request,
                    after,
                });

            let after = sameRange ? newest(slot) : undefined;
            let response = await load(after);

            // Samples stored at another step (the scrape interval changed) can't mix with the new ones.
            if (after !== undefined && response.step !== stored?.step) {
                after = undefined;
                response = await load();
            }

            const { series, start, end, step, status } = response;
            const state = { slot, start, end, step, status };

            // A newer range request took over this slot while this fetch was in flight, or an older
            // cached range became the active observer again without starting a fetch: don't write
            // stale rows or remove that active query.
            const otherActive = queryClient
                .getQueryCache()
                .findAll({ queryKey: [queryPrefix, slot] })
                .some((query) => query.queryKey[2] !== key && query.getObserversCount() > 0);

            if (latestRequest.get(slot) !== requestId || otherActive) {
                queryClient.removeQueries({
                    queryKey: [queryPrefix, slot, key],
                    exact: true,
                    predicate: (query) => query.getObserversCount() === 0,
                });

                return state;
            }

            const full = after === undefined;

            apply(slot, start, series, full);
            lastShown.set(slot, state);
            rememberSlot(slot, {
                ...state,
                range: key,
                local: new Set(),
                updatedAt: Date.now(),
            });

            // This coverage replaced the slot's rows, so older range states can't read them.
            queryClient.removeQueries({
                queryKey: [queryPrefix, slot],
                predicate: (query) => query.queryKey[2] !== key && query.getObserversCount() === 0,
            });

            return state;
        },
        // A new range keeps the previous one on screen, read by its `slot`, until its own lands, so
        // only a first load shows skeletons. (createQueries starts a new observer per key, so
        // keepPreviousData has nothing to keep.)
        placeholderData: () => lastShown.get(slot),
    };
}

/** The stored series of these windows, by slot, clipped to each window's range. */
export function useMetricSeries(windows: () => MetricWindowState[]) {
    const slotsOf = () => [...new Set(windows().map((window) => window.slot))];

    const query = useLiveQuery(
        (q) =>
            q.from({ series: metricSeries }).where(({ series }) => inArray(series.slot, slotsOf())),
        [() => slotsOf().join("\n")],
    );

    const grouped = $derived.by(() => {
        const result = new Map<string, MetricSeries[]>();
        const requested = new Map(windows().map((window) => [window.slot, window]));

        // The live query keeps its rows in deep $state; the collection's own objects aren't proxied,
        // so the sums over thousands of samples don't pay for a proxy read each.
        for (const { key } of query.data) {
            const row = metricSeries.get(key);
            const window = row ? requested.get(row.slot) : undefined;

            if (!row || !window) continue;

            const from = window.start * 1000;
            const to = window.end * 1000;

            const points =
                !row.points.length ||
                (row.points[0]!.time >= from && row.points[row.points.length - 1]!.time <= to)
                    ? row.points
                    : row.points.filter((point) => point.time >= from && point.time <= to);

            const series: MetricSeries = points === row.points ? row : { ...row, points };
            const list = result.get(row.slot);

            if (list) list.push(series);
            else result.set(row.slot, [series]);
        }

        return result;
    });

    return {
        get current() {
            return grouped;
        },
    };
}
