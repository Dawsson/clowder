// Records the landing page's hero after the dashboard or its story changes. It builds the site in
// capture mode (HERO_CAPTURE=1, see astro.config.mjs), plays the story once on the real dashboard in
// headless Chromium (src/components/hero/capture.svelte) and writes what the page ships to
// src/components/hero/recording. Needs Playwright's Chromium: `pnpm exec playwright install chromium`.

import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const site = fileURLToPath(new URL("..", import.meta.url));

const recordings = join(site, "src/components/hero/recording");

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

/** Plays the story once and returns its first frame and the recording of the rest. */
async function record(url) {
    const browser = await chromium.launch();

    try {
        const page = await browser.newPage({
            viewport: { width: 1440, height: 1000 },
            locale: "en-US",
        });

        const failed = new Promise((_, reject) => page.on("pageerror", reject));

        const story = async () => {
            await page.goto(url);
            await page.waitForFunction(() => "heroCapture" in window, undefined, {
                timeout: 10_000,
            });

            const startedAt = Date.now();

            return { ...(await page.evaluate(() => window.heroCapture)), startedAt };
        };

        return await Promise.race([story(), failed]);
    } finally {
        await browser.close();
    }
}

/** Replaces clock times with their distance from the capture, for player.ts to fill in: the charts'
    "04:13 AM" in minutes (`{time:-53}`) and the logs' "12/1/2026, 4:13:05 AM" in seconds. */
function relativeTimes(json, startedAt) {
    return json
        .replace(
            /\d{1,2}\/\d{1,2}\/\d{4}, \d{1,2}:\d{2}:\d{2}\s[AP]M/g,
            (date) => `{date:${Math.round((Date.parse(date) - startedAt) / 1000)}}`,
        )
        .replace(/\b(\d{1,2}):(\d{2})\s([AP])M/g, (_, hours, minutes, half) => {
            const time = new Date(startedAt);

            time.setHours((Number(hours) % 12) + (half === "P" ? 12 : 0), Number(minutes), 0, 0);

            // A label well after the capture is from the day before.
            if (time.getTime() > startedAt + 3_600_000) time.setDate(time.getDate() - 1);

            return `{time:${Math.round((time.getTime() - startedAt) / 60_000)}}`;
        });
}

/** Every class the recording uses, for Tailwind (src/styles/landing.css). */
function usedClasses(html, recording) {
    const markup = [html];
    const classes = new Set();

    const add = (value) => {
        for (const name of value.split(/\s+/)) if (name) classes.add(name);
    };

    for (const [, operations] of recording.frames)
        for (const [, change, value] of operations) {
            if (change === "class" && value) add(value);

            if (Array.isArray(change))
                markup.push(...change.filter((child) => typeof child === "string"));
        }

    for (const [, value] of markup.join("").matchAll(/ class="([^"]*)"/g))
        add(value.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&"));

    return [...classes].toSorted().join("\n");
}

/** The dashboard components' own styles; capture.astro keeps the site's out of its stylesheets. */
function dashboardStyles() {
    const page = readFileSync(join(out, "hero-capture/index.html"), "utf8");

    return [...page.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)]
        .map(([, href]) => readFileSync(join(out, href), "utf8"))
        .join("\n");
}

rmSync(out, { recursive: true, force: true });

try {
    execFileSync("pnpm", ["exec", "astro", "build", "--outDir", out], {
        cwd: site,
        stdio: "inherit",
        env: { ...process.env, HERO_CAPTURE: "1" },
    });

    const server = await serve();

    const { html, recording, startedAt } = await record(
        `http://127.0.0.1:${server.address().port}/hero-capture/`,
    );

    server.close();

    const story = relativeTimes(JSON.stringify(recording), startedAt);

    writeFileSync(join(recordings, "first-frame.html"), html);
    writeFileSync(join(recordings, "story.json"), story);
    writeFileSync(join(recordings, "classes.txt"), `${usedClasses(html, recording)}\n`);
    writeFileSync(join(recordings, "dashboard.css"), dashboardStyles());

    console.log(
        `Recorded ${Math.round(recording.length / 1000)}s of the story in ${recording.frames.length} frames.`,
    );
} finally {
    rmSync(out, { recursive: true, force: true });
}
