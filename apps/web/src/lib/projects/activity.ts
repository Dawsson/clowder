import type { AppRouterClient } from "@clowder/api/routers/index";

export type ActivityEvent = Awaited<
    ReturnType<AppRouterClient["projects"]["listActivity"]>
>["events"][number];

export type ActivityItem =
    | { type: "event"; event: ActivityEvent }
    | { type: "changes"; events: ActivityEvent[] };

// Edits further apart than this are separate pieces of work.
const GROUP_GAP_MS = 10 * 60_000;

/** Collapses one person's back-to-back changes, so editing a few resources reads as one entry. */
export function groupActivity(events: ActivityEvent[]): ActivityItem[] {
    const runs: ActivityEvent[][] = [];

    for (const event of events) {
        const run = runs.at(-1);
        const previous = run?.at(-1);

        if (
            run &&
            previous?.kind === "changed" &&
            event.kind === "changed" &&
            event.actor?.id === previous.actor?.id &&
            new Date(previous.at).getTime() - new Date(event.at).getTime() <= GROUP_GAP_MS
        )
            run.push(event);
        else runs.push([event]);
    }

    return runs.map((run) =>
        run.length > 1 ? { type: "changes", events: run } : { type: "event", event: run[0]! },
    );
}

/** The distinct things a group of changes touched, first touched last. */
export function changedTargets(events: ActivityEvent[]) {
    return [...new Map(events.map(({ target }) => [target.id, target])).values()];
}

const nouns = new Map([
    ["bucket", "bucket"],
    ["environment", "environment"],
    ["group", "group"],
    ["project", "project"],
    ["sandbox", "sandbox"],
    ["volume", "volume"],
]);

const list = new Intl.ListFormat("en-GB");

/** "4 resources, 1 volume and 1 bucket" */
export function describeTargets(events: ActivityEvent[]) {
    const counts = new Map<string, number>();

    for (const { type } of changedTargets(events)) {
        const noun = nouns.get(type) ?? "resource";
        counts.set(noun, (counts.get(noun) ?? 0) + 1);
    }

    return list.format(
        [...counts].map(
            ([noun, count]) =>
                `${count} ${noun}${count === 1 ? "" : noun === "sandbox" ? "es" : "s"}`,
        ),
    );
}

const colors = [
    "bg-violet-500",
    "bg-amber-500",
    "bg-emerald-500",
    "bg-blue-500",
    "bg-red-500",
    "bg-pink-500",
    "bg-cyan-500",
    "bg-orange-500",
];

/** A resource's dot, the same colour everywhere in the feed. */
export function resourceColor(id: string) {
    const hash = [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 1_000_003, 0);

    return colors[hash % colors.length];
}
