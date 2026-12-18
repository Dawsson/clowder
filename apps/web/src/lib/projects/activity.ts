import type { AppRouterClient } from "@clowder/api/routers/index";

export type ActivityEvent = Awaited<
    ReturnType<AppRouterClient["projects"]["listActivity"]>
>["events"][number];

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
