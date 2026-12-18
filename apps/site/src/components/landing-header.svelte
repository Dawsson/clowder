<script lang="ts">
    import ChevronDown from "phosphor-svelte/lib/CaretDownIcon";
    import Github from "phosphor-svelte/lib/GithubLogoIcon";
    import Search from "phosphor-svelte/lib/MagnifyingGlassIcon";
    import Moon from "phosphor-svelte/lib/MoonIcon";
    import Sun from "phosphor-svelte/lib/SunIcon";
    import { slide } from "svelte/transition";
    import ClowderLogo from "$lib/components/clowder-logo.svelte";
    import { useModKey } from "$lib/hooks/use-mod-key.svelte";
    import {
        apiReferenceRoute,
        appName,
        docsRoute,
        gitConfig,
    } from "@/lib/shared";

    // The landing page's header, looking like the docs' (Fumadocs' home layout) without React.

    const links = [
        { text: "Docs", url: docsRoute },
        { text: "API reference", url: apiReferenceRoute },
    ];

    const iconButton =
        "inline-flex items-center justify-center rounded-md p-1.5 transition-colors hover:bg-accent hover:text-accent-foreground [&_svg]:size-5";

    const modKey = useModKey();

    const loadSearch = () => import("./landing-search.svelte");

    let header = $state<HTMLElement>();

    let menuOpen = $state(false);

    let searchOpen = $state(false);

    // Stays mounted once opened, so closing animates and reopening is instant.
    let searchUsed = $state(false);

    function openSearch() {
        searchUsed = true;
        searchOpen = true;
    }

    /** Saved where the docs' theme switch (next-themes) keeps it; Layout.astro applies it on load. */
    function toggleTheme() {
        const root = document.documentElement;

        const theme = root.classList.contains("dark")
            ? "light"
            : "dark";

        root.classList.remove("light", "dark");
        root.classList.add(theme);
        root.style.colorScheme = theme;
        localStorage.setItem("theme", theme);
    }
</script>

<svelte:window
    onkeydown={(event) => {
        if (
            (event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === "k"
        ) {
            event.preventDefault();

            if (searchOpen) searchOpen = false;
            else openSearch();
        }
    }}
    onclick={({ target }) => {
        if (target instanceof Node && !header?.contains(target))
            menuOpen = false;
    }}
/>

{#snippet github()}
    <a
        href="https://github.com/{gitConfig.user}/{gitConfig.repo}"
        target="_blank"
        rel="noreferrer noopener"
        aria-label="GitHub"
        class={iconButton}
    >
        <Github weight="fill" aria-hidden="true" />
    </a>
{/snippet}

{#snippet themeSwitch()}
    <button
        type="button"
        aria-label="Toggle theme"
        class="inline-flex items-center rounded-full border p-1 *:size-6.5 *:rounded-full *:p-1.5"
        onclick={toggleTheme}
    >
        <Sun
            weight="fill"
            class="text-muted-foreground not-dark:bg-accent not-dark:text-accent-foreground"
            aria-hidden="true"
        />
        <Moon
            weight="fill"
            class="text-muted-foreground dark:bg-accent dark:text-accent-foreground"
            aria-hidden="true"
        />
    </button>
{/snippet}

<header bind:this={header} class="sticky top-0 z-40 h-14">
    <nav
        class={[
            "border-b bg-background/80 backdrop-blur-lg transition-[box-shadow,border-radius]",
            menuOpen && "max-lg:rounded-b-2xl max-lg:shadow-lg",
        ]}
    >
        <div
            class="mx-auto flex h-14 w-full max-w-[1400px] items-center px-4"
        >
            <a
                href="/"
                class="inline-flex items-center gap-2.5 font-semibold"
            >
                <ClowderLogo class="size-6 text-primary" />
                {appName}
            </a>
            <ul class="flex items-center gap-2 px-6 max-sm:hidden">
                {#each links as link (link.url)}
                    <li>
                        <a
                            href={link.url}
                            class="inline-flex p-2 text-sm text-muted-foreground transition-colors hover:text-accent-foreground"
                        >
                            {link.text}
                        </a>
                    </li>
                {/each}
            </ul>
            <div
                class="flex flex-1 items-center justify-end gap-1.5 max-lg:hidden"
            >
                <button
                    type="button"
                    aria-haspopup="dialog"
                    class="inline-flex w-full max-w-[240px] items-center gap-2 rounded-full border bg-secondary/50 p-1.5 ps-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                    onpointerenter={loadSearch}
                    onfocus={loadSearch}
                    onclick={openSearch}
                >
                    <Search
                        weight="bold"
                        class="size-4"
                        aria-hidden="true"
                    />
                    Search
                    <span class="ms-auto inline-flex gap-0.5">
                        {#each [modKey.current, "K"] as key (key)}
                            <kbd
                                class="rounded-md border bg-background px-1.5"
                            >
                                {key}
                            </kbd>
                        {/each}
                    </span>
                </button>
                {@render themeSwitch()}
                {@render github()}
            </div>
            <div class="ms-auto -me-1.5 flex items-center lg:hidden">
                <button
                    type="button"
                    aria-label="Search"
                    aria-haspopup="dialog"
                    class={iconButton}
                    onclick={openSearch}
                >
                    <Search weight="bold" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    aria-label="Toggle menu"
                    aria-expanded={menuOpen}
                    class={iconButton}
                    onclick={() => (menuOpen = !menuOpen)}
                >
                    <ChevronDown
                        weight="bold"
                        class={[
                            "transition-transform",
                            menuOpen && "rotate-180",
                        ]}
                        aria-hidden="true"
                    />
                </button>
            </div>
        </div>
        {#if menuOpen}
            <div
                class="flex flex-col p-4 pt-2 sm:flex-row sm:items-center sm:justify-end lg:hidden"
                transition:slide={{ duration: 200 }}
            >
                {#each links as link (link.url)}
                    <a
                        href={link.url}
                        class="py-1.5 transition-colors hover:text-foreground/50 sm:hidden"
                    >
                        {link.text}
                    </a>
                {/each}
                <div
                    class="-ms-1.5 flex items-center justify-between gap-2 max-sm:mt-2"
                >
                    {@render github()}
                    {@render themeSwitch()}
                </div>
            </div>
        {/if}
    </nav>
</header>

{#if searchUsed}
    {#await loadSearch() then { default: LandingSearch }}
        <LandingSearch bind:open={searchOpen} />
    {/await}
{/if}
