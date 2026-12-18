import { createResources, edit, latestDeployment, reset, settled } from "./backend";

// The hero's story, told with the dashboard's own controls: it types into the add palette, presses
// Enter, clicks Deploy and opens panels the way a person would, at a person's pace. It plays once,
// while scripts/capture-hero.mjs records it; each chapter carries on from the one before.

const chapters = ["Deploy", "Connect", "Scale", "Observe", "Grow"] as const;

type Chapter = (typeof chapters)[number];

/** What the story can do to the dashboard; the hero wires these to its URL state and routes. */
export interface Stage {
    root: HTMLElement;
    /** Resets the dashboard's search params between chapters. */
    navigate: (params: Record<string, string | null>) => void;
    visit: (view: "canvas" | "metrics") => void;
}

const typing = 85;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits for `check` to hold, checking as the dashboard re-renders. */
async function until<T>(check: () => T | null | undefined | false, timeout = 15_000) {
    const end = Date.now() + timeout;

    for (;;) {
        const value = check();

        if (value) return value;

        if (Date.now() > end) throw new Error("The dashboard didn't get there in time.");

        await wait(50);
    }
}

const find = <T extends Element>(stage: Stage, selector: string) =>
    until(() => stage.root.querySelector<T>(selector));

const button = (stage: Stage, label: string) =>
    until(() =>
        [...stage.root.querySelectorAll<HTMLButtonElement>("button")].find(
            (item) => item.textContent?.trim() === label && !item.disabled,
        ),
    );

const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;

/** Types into an input key by key, as the dashboard's own inputs expect. */
async function type(input: HTMLInputElement, text: string) {
    for (const character of text) {
        setValue?.call(input, input.value + character);
        input.dispatchEvent(
            new InputEvent("input", { bubbles: true, data: character, inputType: "insertText" }),
        );
        await wait(typing);
    }
}

function press(input: HTMLElement, key: string) {
    input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

/** Picks an entry in the open add palette by typing part of its name. */
async function choose(stage: Stage, placeholder: string, text: string) {
    const input = await find<HTMLInputElement>(stage, `input[placeholder^="${placeholder}"]`);

    await wait(600);
    await type(input, text);
    await wait(450);
    press(input, "Enter");
}

async function deploy(stage: Stage) {
    await wait(1200);
    (await button(stage, "Deploy")).click();
}

function click(element: Element) {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
}

/** Escape, which the canvas listens for on the window: it steps back a panel at a time. */
function escape() {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

/** Clicks a card, opens its newest deployment's logs and stays until every deployment finishes. */
async function watch(stage: Stage, resource: string) {
    const logs = 'button[aria-label^="View logs for"]';
    const card = await find(stage, `.svelte-flow__node[data-id="${resource}"]`);

    await wait(700);

    // A card that was just created is open already; clicking it again would close it.
    if (!card.classList.contains("selected")) click(card);

    await wait(1300);

    click(await find(stage, logs));
    await until(settled, 30_000);
    // Only a beat on the finished deployment: watching is the slow part.
    await wait(600);
    escape();
    await wait(700);
    escape();
    await wait(800);
}

/** Fits every card in view, with the canvas's own control. */
async function center(stage: Stage) {
    click(await find(stage, 'button[aria-label="Center canvas"]'));
}

const steps: Record<Chapter, (stage: Stage) => Promise<void>> = {
    // An empty project opens on the add palette: pick a repository and deploy it.
    async Deploy(stage) {
        await wait(1200);
        await choose(stage, "What would you like to create?", "git");
        await choose(stage, "Search repositories", "store");
        await deploy(stage);
        await watch(stage, "storefront");
    },

    // Add PostgreSQL, point the storefront at it and ship both.
    async Connect(stage) {
        await wait(800);
        (await button(stage, "Add")).click();
        await choose(stage, "What would you like to create?", "data");
        await choose(stage, "Choose a database", "post");
        await until(
            () =>
                latestDeployment("postgresql") === null &&
                stage.root.textContent?.includes("postgresql"),
        );
        await wait(900);
        edit("storefront", { references: ["postgresql"] });
        await deploy(stage);
        await watch(stage, "postgresql");
    },

    // Three replicas of the storefront.
    async Scale(stage) {
        await wait(1000);
        edit("storefront", { replicas: 3, references: ["postgresql"] });
        await deploy(stage);
        await watch(stage, "storefront");
    },

    async Observe(stage) {
        await wait(600);
        stage.visit("metrics");
        await wait(3500);
        stage.visit("canvas");
        // The canvas is back before the next chapter starts, so jumping to that one opens on it.
        await wait(300);
    },

    // The project grows: a cache, a worker, buckets and analytics, then one deploy for all of it.
    async Grow(stage) {
        for (const names of [
            ["redis"],
            ["worker"],
            ["uploads", "invoices", "backups"],
            ["clickhouse"],
        ]) {
            await wait(1000);
            createResources(names);
            await wait(250);
            await center(stage);
        }

        await deploy(stage);
        await until(settled, 30_000);
        await wait(1000);
    },
};

/** Opens the empty project and waits until the add palette has settled: the story's first frame. */
export async function open(stage: Stage) {
    reset();
    stage.visit("canvas");
    await find(stage, 'input[placeholder^="What would you like to create?"]');
    await wait(1500);
}

/** Plays the story once. */
export async function play(stage: Stage, onChapter: (chapter: Chapter) => void) {
    for (const chapter of chapters) {
        onChapter(chapter);
        stage.navigate({ node: null, deployment: null, add: null, tab: null });
        stage.visit("canvas");
        await steps[chapter](stage);
    }
}
