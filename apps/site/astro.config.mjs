// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import fumadocs from "@fumadocs/astro";
import svelte from "@astrojs/svelte";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** A path inside the web app, whose Svelte components the landing page's hero renders. */
const web = (/** @type {string} */ path) =>
    fileURLToPath(new URL(`../web/${path}`, import.meta.url));

/** A path inside this site. */
const site = (/** @type {string} */ path) => fileURLToPath(new URL(path, import.meta.url));

/** Set by scripts/capture-hero.mjs: adds the page where the live dashboard plays the hero's story, to record it. */
const capture = process.env.HERO_CAPTURE === "1";

export default defineConfig({
    site: "https://clowder.run",
    // The capture script saves only linked stylesheets, and Astro inlines small ones by default.
    build: { inlineStylesheets: capture ? "never" : "auto" },
    integrations: [
        // The landing page's feature cards render the web app's own Svelte components (apps/web/src/lib).
        svelte(),
        {
            name: "hero-capture",
            hooks: {
                "astro:config:setup": ({ injectRoute }) => {
                    if (capture)
                        injectRoute({
                            pattern: "/hero-capture",
                            entrypoint: "./src/components/hero/capture.astro",
                        });
                },
            },
        },
        fumadocs({
            components: "./src/components/mdx.tsx",
            includeProcessedMarkdown: true,
            mdastPlugins: (plugins) => [
                ...plugins,
                {
                    // Sätteri drops the code fence meta (`title="..."`) on its way to hast, so pass it as the
                    // `metastring` property, which Fumadocs' rehype-code reads.
                    name: "code-meta",
                    code(node, ctx) {
                        if (!node.meta) return;
                        ctx.setProperty(node, "data", {
                            ...node.data,
                            hProperties: { metastring: node.meta },
                        });
                    },
                },
                {
                    // Astro renders Markdown images outside the React island, where the `img` MDX component
                    // never applies, so turn each into `<ImageZoom>`, which the island renders.
                    name: "image-zoom",
                    image(node, ctx) {
                        ctx.replaceNode(node, {
                            type: "mdxJsxTextElement",
                            name: "ImageZoom",
                            children: [],
                            attributes: [
                                { type: "mdxJsxAttribute", name: "src", value: node.url },
                                { type: "mdxJsxAttribute", name: "alt", value: node.alt ?? "" },
                            ],
                        });
                    },
                },
            ],
        }),
    ],
    vite: {
        plugins: [
            tailwindcss(),
            {
                // The hero renders the web app's route pages, whose <svelte:head> would retitle the page.
                name: "hero-no-head",
                enforce: "pre",
                transform(code, id) {
                    if (!id.includes("/apps/web/src/routes/") || !id.endsWith(".svelte")) return;

                    return code.replace(/<svelte:head>[\s\S]*?<\/svelte:head>/g, "");
                },
            },
        ],
        // What the web app's Vite config defines, for its components the site renders.
        define: {
            __APP_VERSION__: JSON.stringify(
                JSON.parse(readFileSync(web("package.json"), "utf8")).version,
            ),
            __GIT_COMMIT__: "null",
        },
        // fumadocs-ui (aliased to @fumadocs/base-ui) components import their own CSS, which Node can't load unbundled.
        resolve: {
            noExternal: ["fumadocs-ui", "@fumadocs/base-ui"],
            alias: [
                ...(capture
                    ? [
                          {
                              find: /^.*\/canvas-chart\.svelte$/,
                              replacement: site("src/components/hero/capture-chart.svelte"),
                          },
                          {
                              find: /^.*\/canvas-dots\.svelte$/,
                              replacement: site("src/components/hero/capture-dots.svelte"),
                          },
                          {
                              find: /^@xyflow\/svelte$/,
                              replacement: web("node_modules/@xyflow/svelte/dist/lib/index.js"),
                          },
                          {
                              find: "@tanstack/charts/svelte",
                              replacement: web(
                                  "node_modules/@tanstack/charts/dist/svelte/index.js",
                              ),
                          },
                      ]
                    : []),
                // The hero runs the dashboard's own components against a scripted API (src/components/hero).
                { find: "$lib/api/orpc", replacement: site("src/components/hero/api.ts") },
                // Only the canvas panel's panel-size.svelte.ts imports this name.
                {
                    find: /^\.\/panel-width$/,
                    replacement: site("src/components/hero/panel-width.ts"),
                },
                {
                    find: "$app/state",
                    replacement: site("src/components/hero/app-state.svelte.ts"),
                },
                {
                    find: "$app/navigation",
                    replacement: site("src/components/hero/app-navigation.ts"),
                },
                {
                    find: "$app/environment",
                    replacement: site("src/components/hero/app-environment.ts"),
                },
                {
                    find: /^\$lib\/components\/ui\/skeleton$/,
                    replacement: site("src/components/hero/stubs/skeleton.ts"),
                },
                {
                    find: "$lib/api/auth-client",
                    replacement: site("src/components/hero/stubs/auth-client.ts"),
                },
                { find: "$lib", replacement: web("src/lib") },
                // The web app's copy: the site's would be a second one, whose context the app's components can't see.
                {
                    find: "nuqs-svelte/adapters/custom",
                    replacement: web("node_modules/nuqs-svelte/dist/adapters/custom.js"),
                },
            ],
            // One copy for the site and the web app's components: both packages share state through Svelte context.
            dedupe: ["svelte", "@tanstack/svelte-query"],
        },
    },
});
