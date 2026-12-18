import { expect, it } from "vite-plus/test";
import {
    describeTargets,
    groupActivity,
    type ActivityEvent,
} from "../../apps/web/src/lib/projects/activity";

let nextId = 0;

function change(minute: number, target: string, type = "compose", actorId = "ada") {
    return {
        id: String(nextId++),
        at: new Date(Date.UTC(2026, 0, 1, 12, minute)),
        kind: "changed",
        action: "resource.update_spec",
        status: null,
        target: { id: target, name: target, type, open: true },
        actor: { id: actorId, type: "user", name: actorId, image: null },
    } satisfies ActivityEvent;
}

const sizes = (events: ActivityEvent[]) =>
    groupActivity(events).map((item) => (item.type === "changes" ? item.events.length : 1));

it("groups one person's back-to-back changes", () => {
    expect(sizes([change(30, "api"), change(25, "web"), change(16, "api")])).toEqual([3]);
});

it("splits at another person, a long pause, or anything that isn't a change", () => {
    expect(sizes([change(30, "api"), change(29, "api", "compose", "bob")])).toEqual([1, 1]);
    expect(sizes([change(30, "api"), change(19, "api")])).toEqual([1, 1]);
    expect(
        sizes([change(30, "api"), { ...change(29, "api"), kind: "created" }, change(28, "api")]),
    ).toEqual([1, 1, 1]);
});

it("counts what the changes touched once each", () => {
    expect(
        describeTargets([
            change(5, "api"),
            change(4, "api"),
            change(3, "web", "database"),
            change(2, "data", "volume"),
            change(1, "vm", "sandbox"),
            change(0, "vm2", "sandbox"),
        ]),
    ).toBe("2 resources, 1 volume and 2 sandboxes");
});
