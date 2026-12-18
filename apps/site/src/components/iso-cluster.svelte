<script lang="ts">
    // An isometric cluster drawn as a floor of machines, one tile each, with containers stacked on
    // them like blocks: a taller stack is a busier machine. On a loop, home-lab joins over SSH and
    // some containers hop over from the busy machines to it.

    type Point = [number, number, number];

    type Phase = "before" | "join" | "after";

    const cos30 = Math.cos(Math.PI / 6);

    function project([x, y, z]: Point): [number, number] {
        return [(x - y) * cos30, (x + y) / 2 - z];
    }

    function points(corners: Point[]) {
        return corners
            .map((corner) => project(corner).join(","))
            .join(" ");
    }

    /** The top, front and side faces of a box. */
    function faces(
        [x, y, z]: Point,
        [w, d, h]: Point,
    ): [string, Point[]][] {
        const [x1, y1, z1] = [x + w, y + d, z + h];

        return [
            [
                "top",
                [
                    [x, y, z1],
                    [x1, y, z1],
                    [x1, y1, z1],
                    [x, y1, z1],
                ],
            ],
            [
                "front",
                [
                    [x, y1, z],
                    [x1, y1, z],
                    [x1, y1, z1],
                    [x, y1, z1],
                ],
            ],
            [
                "side",
                [
                    [x1, y, z],
                    [x1, y1, z],
                    [x1, y1, z1],
                    [x1, y, z1],
                ],
            ],
        ];
    }

    const tile = 96;

    const gap = 16;

    const thickness = 10;

    const block = 30;

    const blockHeight = 16;

    const inset = 6;

    const machines = [
        { name: "fsn1", kind: "Hetzner" },
        { name: "bru", kind: "BelgiumVM" },
        { name: "home-lab", kind: "under the desk" },
    ];

    // Where each container sits: [machine, slot] before home-lab joins and after the rebalance.
    // Slots fill a 2×2 grid per level, so slot 4 is the first block of the second level. Every
    // machine runs its own Caddy and Alloy, so home-lab's start fresh (no `before`) when it joins.
    // Listed in their final drawing order: machine by machine, back to front.
    const containers: {
        logo: string;
        before?: [number, number];
        after: [number, number];
    }[] = [
        { logo: "caddy", before: [0, 0], after: [0, 0] },
        { logo: "alloy", before: [0, 1], after: [0, 1] },
        { logo: "postgresql", before: [0, 2], after: [0, 2] },
        { logo: "docker", before: [0, 3], after: [0, 3] },
        { logo: "caddy", before: [1, 0], after: [1, 0] },
        { logo: "alloy", before: [1, 1], after: [1, 1] },
        { logo: "clickhouse", before: [1, 2], after: [1, 2] },
        { logo: "caddy", after: [2, 0] },
        { logo: "alloy", after: [2, 1] },
        { logo: "greptimedb", before: [0, 4], after: [2, 2] },
        { logo: "redis", before: [0, 5], after: [2, 3] },
        { logo: "postgresql", before: [1, 3], after: [2, 4] },
    ];

    const moved = containers.filter(
        (container) =>
            container.before &&
            container.before[0] !== container.after[0],
    ).length;

    const [lx, ly] = project([inset, inset, blockHeight]);

    function slotPoint([machine, slot]: [number, number]): Point {
        const column = slot % 2;
        const row = Math.floor(slot / 2) % 2;
        const level = Math.floor(slot / 4);

        return [
            machine * (tile + gap) + 14 + column * (block + 8),
            14 + row * (block + 8),
            thickness + level * blockHeight,
        ];
    }

    // Each step of the loop and how long it holds, in milliseconds.
    const steps: [Phase, number][] = [
        ["before", 2600],
        ["join", 1200],
        ["after", 4200],
    ];

    let phase = $state<Phase>("before");

    const joined = $derived(phase !== "before");

    $effect(() => {
        if (
            window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches
        ) {
            phase = "after";

            return;
        }

        let step = 0;

        let timer = setTimeout(function next() {
            step = (step + 1) % steps.length;
            phase = steps[step][0];
            timer = setTimeout(next, steps[step][1]);
        }, steps[0][1]);

        return () => clearTimeout(timer);
    });
</script>

{#snippet box(at: Point, size: Point)}
    {#each faces(at, size) as [face, corners] (face)}
        <polygon class={face} points={points(corners)} />
    {/each}
{/snippet}

<svg
    class="iso w-full overflow-visible"
    viewBox="-100 -90 400 340"
    role="img"
    aria-label="Machines from Hetzner and OVH running containers; a home-lab server joins the cluster over SSH and {moved} containers move onto it"
>
    {#each machines as machine, index (machine.name)}
        {@const x = index * (tile + gap)}
        {@const [tx, ty] = project([x + tile / 2, tile, 0])}
        <g
            class="machine"
            data-hidden={index === machines.length - 1 && !joined}
        >
            {@render box([x, 0, 0], [tile, tile, thickness])}
            <text
                class="name"
                x={tx}
                y={ty + 34}
                text-anchor="middle"
            >
                {machine.name}
            </text>
            <text x={tx} y={ty + 48} text-anchor="middle">
                {machine.kind}
            </text>
        </g>
    {/each}
    {#each containers as container, index (index)}
        {@const fresh = !container.before}
        {@const hidden = fresh && !joined}
        {@const hops =
            !fresh && container.before?.[0] !== container.after[0]}
        {@const [x, y] = project(
            slotPoint(
                phase === "after" || !container.before
                    ? container.after
                    : container.before,
            ),
        )}
        <g
            class="container"
            data-on={hops && phase === "after"}
            data-hidden={hidden}
            style:transform="translate({x}px, {y -
                (hidden ? 30 : 0)}px)"
            style:transition-delay={hops
                ? `${(index % 4) * 0.12}s`
                : undefined}
        >
            {@render box([0, 0, 0], [block, block, blockHeight])}
            <!-- The logo lies flat on the top face: the matrix maps image x and y onto the world's x and y axes. -->
            <image
                href="/icons/{container.logo}.svg"
                width={block - inset * 2}
                height={block - inset * 2}
                transform="translate({lx} {ly}) matrix({cos30} 0.5 {-cos30} 0.5 0 0)"
            />
        </g>
    {/each}

    <text class="caption" x={-90} y={-70}>
        {joined
            ? `home-lab joined over SSH, ${moved} containers moved`
            : `${machines.length - 1} machines, ${containers.filter((container) => container.before).length} containers`}
    </text>
</svg>
