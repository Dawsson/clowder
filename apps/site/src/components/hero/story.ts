import { createResources, edit, latestDeployment, reset, seed, settled } from "./backend";

// The hero's story, told with the dashboard's own controls: it types into the add palette, presses
// Enter, clicks Deploy and opens panels the way a person would, at a person's pace. Each chapter
// starts from the project the chapters before it leave behind.

export const chapters = ["Deploy", "Connect", "Scale", "Observe", "Grow"] as const;

export type Chapter = (typeof chapters)[number];

/** What the story can do to the dashboard; the hero wires these to its URL state and routes. */
export interface Stage {
    root: HTMLElement;
    /** Resets the dashboard's search params between chapters. */
    navigate: (params: Record<string, string | null>) => void;
    visit: (view: "canvas" | "metrics") => void;
    signal: AbortSignal;
}

const typing = 85;

function wait(stage: Stage, ms: number) {
    return new Promise<void>((resolve, reject) => {
        const abort = () => {
            clearTimeout(timer);
            reject(stage.signal.reason);
        };

        const timer = setTimeout(() => {
            stage.signal.removeEventListener("abort", abort);
            resolve();
        }, ms);

        stage.signal.addEventListener("abort", abort, { once: true });
    });
}

/** Waits for `check` to hold, checking as the dashboard re-renders. */
async function until<T>(stage: Stage, check: () => T | null | undefined | false, timeout = 15_000) {
    const end = Date.now() + timeout;

    for (;;) {
        const value = check();

        if (value) return value;

        if (Date.now() > end) throw new Error("The dashboard didn't get there in time.");

        await wait(stage, 50);
    }
}

const find = <T extends Element>(stage: Stage, selector: string) =>
    until(stage, () => stage.root.querySelector<T>(selector));

const button = (stage: Stage, label: string) =>
    until(stage, () =>
        [...stage.root.querySelectorAll<HTMLButtonElement>("button")].find(
            (item) => item.textContent?.trim() === label && !item.disabled,
        ),
    );

const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;

/** Types into an input key by key, as the dashboard's own inputs expect. */
async function type(stage: Stage, input: HTMLInputElement, text: string) {
    for (const character of text) {
        setValue?.call(input, input.value + character);
        input.dispatchEvent(
            new InputEvent("input", { bubbles: true, data: character, inputType: "insertText" }),
        );
        await wait(stage, typing);
    }
}

function press(input: HTMLElement, key: string) {
    input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

/** Picks an entry in the open add palette by typing part of its name. */
async function choose(stage: Stage, placeholder: string, text: string) {
    const input = await find<HTMLInputElement>(stage, `input[placeholder^="${placeholder}"]`);

    await wait(stage, 600);
    await type(stage, input, text);
    await wait(stage, 450);
    press(input, "Enter");
}

async function deploy(stage: Stage) {
    await wait(stage, 1200);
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

    await wait(stage, 700);

    // A card that was just created is open already; clicking it again would close it.
    if (!card.classList.contains("selected")) click(card);

    await wait(stage, 1300);

    click(await find(stage, logs));
    await until(stage, settled, 30_000);
    // Only a beat on the finished deployment: watching is the slow part.
    await wait(stage, 600);
    escape();
    await wait(stage, 700);
    escape();
    await wait(stage, 800);
}

/** Fits every card in view, with the canvas's own control. */
async function center(stage: Stage) {
    click(await find(stage, 'button[aria-label="Center canvas"]'));
}

const steps: Record<Chapter, (stage: Stage) => Promise<void>> = {
    // An empty project opens on the add palette: pick a repository and deploy it.
    async Deploy(stage) {
        await wait(stage, 1200);
        await choose(stage, "What would you like to create?", "git");
        await choose(stage, "Search repositories", "store");
        await deploy(stage);
        await watch(stage, "storefront");
    },

    // Add PostgreSQL, point the storefront at it and ship both.
    async Connect(stage) {
        await wait(stage, 800);
        (await button(stage, "Add")).click();
        await choose(stage, "What would you like to create?", "data");
        await choose(stage, "Choose a database", "post");
        await until(
            stage,
            () =>
                latestDeployment("postgresql") === null &&
                stage.root.textContent?.includes("postgresql"),
        );
        await wait(stage, 900);
        edit("storefront", { references: ["postgresql"] });
        await deploy(stage);
        await watch(stage, "postgresql");
    },

    // Three replicas of the storefront.
    async Scale(stage) {
        await wait(stage, 1000);
        edit("storefront", { replicas: 3, references: ["postgresql"] });
        await deploy(stage);
        await watch(stage, "storefront");
    },

    async Observe(stage) {
        await wait(stage, 600);
        stage.visit("metrics");
        await wait(stage, 3500);
        stage.visit("canvas");
    },

    // The project grows: a cache, a worker, buckets and analytics, then one deploy for all of it.
    async Grow(stage) {
        for (const names of [
            ["redis"],
            ["worker"],
            ["uploads", "invoices", "backups"],
            ["clickhouse"],
        ]) {
            await wait(stage, 1000);
            createResources(names);
            await wait(stage, 250);
            await center(stage);
        }

        await deploy(stage);
        await until(stage, settled, 30_000);
        await wait(stage, 1000);
    },
};

/** The project each chapter starts from: what the chapters before it built, already deployed. */
function setUp(chapter: Chapter) {
    reset();

    const index = chapters.indexOf(chapter);

    const storefront = {
        references: index >= 2 ? ["postgresql"] : [],
        replicas: index >= 3 ? 3 : 1,
    };

    if (index >= 1) seed(["storefront"], { storefront });

    if (index >= 2) seed(["postgresql"]);
}

/** Plays the story from `chapter` on, looping, until `stage.signal` aborts. */
/** Shows where `chapter` starts and holds still there, for visitors who ask for reduced motion. */
export function show(stage: Stage, chapter: Chapter, onChapter: (chapter: Chapter) => void) {
    setUp(chapter);
    onChapter(chapter);
    stage.navigate({ node: null, deployment: null, add: null, tab: null });
    stage.visit("canvas");
}

export async function play(stage: Stage, from: Chapter, onChapter: (chapter: Chapter) => void) {
    let index = chapters.indexOf(from);

    setUp(from);

    for (;;) {
        const chapter = chapters[index % chapters.length] ?? "Deploy";

        if (chapter === "Deploy") setUp("Deploy");

        onChapter(chapter);
        stage.navigate({ node: null, deployment: null, add: null, tab: null });
        stage.visit("canvas");

        try {
            await steps[chapter](stage);
        } catch (cause) {
            if (stage.signal.aborted) return;

            // A step the dashboard didn't reach: move on rather than freeze the hero.
            console.warn(cause);
        }

        index += 1;
    }
}
