// Regenerates the landing page's captured parts after the dashboard or its story changes: the metrics
// page the Observe chapter shows (src/components/hero/metrics-*.html) and the Phosphor icon weights
// the hero and feature cards draw (src/components/hero/icons.json). It builds the site in capture
// mode (HERO_CAPTURE=1, see astro.config.mjs), plays one loop of the story in headless Chromium and
// records what was on screen. Needs Playwright's Chromium: `pnpm exec playwright install chromium`.

import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const site = fileURLToPath(new URL("..", import.meta.url));

const hero = join(site, "src/components/hero");

// Inside the site: Astro moves its build output with a rename, which fails across filesystems.
const out = join(site, ".hero-capture");

const types = new Map(
    Object.entries({
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".woff2": "font/woff2",
    }),
);

/** Serves the build on a free port. */
function serve() {
    const server = createServer((request, response) => {
        const path = new URL(request.url ?? "/", "http://localhost").pathname;

        const file = resolve(
            out,
            `.${decodeURIComponent(path.endsWith("/") ? `${path}index.html` : path)}`,
        );

        if (!file.startsWith(out + sep)) {
            response.writeHead(404);
            response.end();

            return;
        }

        try {
            const body = readFileSync(file);

            response.writeHead(200, {
                "content-type": types.get(extname(file)) ?? "application/octet-stream",
            });
            response.end(body);
        } catch {
            response.writeHead(404);
            response.end();
        }
    });

    return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

/** Plays the story once and returns the metrics page's markup and every icon path drawn outside it. */
async function record(url) {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];

    page.on("pageerror", (error) => errors.push(error.message));

    await page.addInitScript(() => {
        // The live metrics page is captured as markup, so its icons need no components.
        const metricsPage = ".hero-dashboard .space-y-4.overflow-x-clip";
        const headerActions = ".hero-dashboard header > div.flex.max-w-full.shrink-0.grow";
        const paths = new Set();
        const chapters = [];

        function grab() {
            const metrics = document.querySelector(metricsPage) !== null;

            for (const path of document.querySelectorAll("svg[viewBox='0 0 256 256'] path")) {
                if (path.closest(metricsPage) || (metrics && path.closest(headerActions))) continue;
                paths.add(path.getAttribute("d"));
            }

            const chapter = document
                .querySelector('[aria-label="Story chapters"] [aria-pressed="true"]')
                ?.textContent?.trim();

            if (chapter && chapter !== chapters.at(-1)) chapters.push(chapter);
        }

        window.capture = { paths, chapters };
        document.addEventListener("DOMContentLoaded", grab);
        new MutationObserver(grab).observe(document, {
            subtree: true,
            childList: true,
            attributes: true,
        });
    });

    await page.goto(url);

    // The metrics page once its charts have drawn.
    await page.waitForFunction(
        () =>
            document.querySelectorAll(".hero-dashboard .space-y-4.overflow-x-clip svg").length >= 3,
        undefined,
        { timeout: 120_000 },
    );
    await page.waitForTimeout(1500);

    const metrics = await page.evaluate(() => ({
        page: document.querySelector(".hero-dashboard .space-y-4.overflow-x-clip").outerHTML,
        toolbar: document.querySelector(
            ".hero-dashboard header > div.flex.max-w-full.shrink-0.grow",
        ).innerHTML,
        now: Date.now(),
    }));

    // Back to the first chapter after the last: every chapter has played.
    await page.waitForFunction(
        () => {
            const chapters = window.capture.chapters;

            return chapters.includes("Grow") && chapters.at(-1) === "Deploy";
        },
        undefined,
        { timeout: 120_000 },
    );

    const paths = await page.evaluate(() => [...window.capture.paths]);

    await browser.close();

    if (errors.length) throw new Error(`The hero failed while capturing:\n${errors.join("\n")}`);

    return { metrics, paths: new Set(paths) };
}

/** Drops what only the live page needs: Svelte's hydration comments and the chart's keys. */
function clean(html) {
    return html
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/ data-ts-key="[^"]*"/g, "")
        .replace(/ tabindex="0"/g, "");
}

/** Replaces the chart's time labels ("04:13 AM") with minutes before the capture: `{time:-53}`. */
function relativeTimes(html, now) {
    return html.replace(/>(\d{1,2}):(\d{2})\s?([AP])M</g, (_, hours, minutes, half) => {
        const time = new Date(now);

        time.setHours((Number(hours) % 12) + (half === "P" ? 12 : 0), Number(minutes), 0, 0);

        // A label after the capture is from the day before.
        if (time.getTime() > now) time.setDate(time.getDate() - 1);

        return `>{time:${Math.round((time.getTime() - now) / 60_000)}}<`;
    });
}

/** The weights of each Phosphor icon whose every path was drawn. */
function iconWeights(paths) {
    const lib = realpathSync(join(site, "../web/node_modules/phosphor-svelte/lib"));
    const icons = {};

    for (const file of readdirSync(lib).toSorted()) {
        if (!file.endsWith("Icon.svelte")) continue;

        const source = readFileSync(join(lib, file), "utf8");

        const branches = source.matchAll(
            /\{(?:#if|:else if) weight === "(\w+)"\}([\s\S]*?)(?=\{:else|\{\/if\})/g,
        );

        for (const [, weight, body] of branches) {
            const drawn = [...body.matchAll(/ d="([^"]+)"/g)];

            // Duotone repeats the regular outline, so one shared path doesn't mean it was drawn.
            if (drawn.length && drawn.every(([, path]) => paths.has(path)))
                (icons[file.replace(".svelte", "")] ??= []).push(weight);
        }
    }

    return icons;
}

rmSync(out, { recursive: true, force: true });

try {
    execFileSync("pnpm", ["exec", "astro", "build", "--outDir", out], {
        cwd: site,
        stdio: "inherit",
        env: { ...process.env, HERO_CAPTURE: "1" },
    });

    const server = await serve();
    const { metrics, paths } = await record(`http://127.0.0.1:${server.address().port}/`);

    server.close();

    const icons = iconWeights(paths);

    writeFileSync(
        join(hero, "metrics-page.html"),
        `${relativeTimes(clean(metrics.page), metrics.now)}\n`,
    );
    writeFileSync(join(hero, "metrics-toolbar.html"), `${clean(metrics.toolbar)}\n`);
    writeFileSync(join(hero, "icons.json"), `${JSON.stringify(icons, null, 4)}\n`);

    console.log(`Captured the metrics page and ${Object.keys(icons).length} icons.`);
} finally {
    rmSync(out, { recursive: true, force: true });
}
