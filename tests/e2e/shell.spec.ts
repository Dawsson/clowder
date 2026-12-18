import { expect, test } from "@playwright/test";
import { ids, routeRpc, sql } from "./fixtures";

test("the page scrolls inside the shell and back restores the position", async ({ page }) => {
    // Short enough that the home page overflows.
    await page.setViewportSize({ width: 1280, height: 360 });
    await page.goto("/");

    await expect(page.getByRole("main").getByText("Shop", { exact: true })).toBeVisible();

    const header = page.locator("main > header");
    const scroller = page.locator("main > header + div > div");
    const top = () => scroller.evaluate((node) => node.scrollTop);
    const headerBox = await header.boundingBox();

    await scroller.hover();
    await page.mouse.wheel(0, 60);
    await expect.poll(top).toBe(60);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await header.boundingBox()).toEqual(headerBox);

    await page.getByRole("link", { name: "Clusters", exact: true }).first().click();
    await page.waitForURL("**/clusters");
    await expect.poll(top).toBe(0);

    await page.goBack();
    await expect(page.getByRole("main").getByText("Shop", { exact: true })).toBeVisible();
    await expect.poll(top).toBe(60);
});

test("back restores the position once a slow, uncached list arrives", async ({ page }) => {
    let hold = false;
    let release = () => {};

    const held = new Promise<void>((done) => (release = done));

    await routeRpc(page, "cluster/listClusters", (route) => {
        if (hold) void held.then(route.forward);
        else route.forward();
    });
    // Enough rows to scroll well past the loading placeholder.
    await sql(
        `INSERT INTO clusters (id, name, organization_id, sidecar_url, sidecar_token, created_at, updated_at)
         SELECT gen_random_uuid(), 'Scroll ' || n, organization_id, sidecar_url, sidecar_token, created_at, updated_at
         FROM clusters, generate_series(1, 22) n WHERE id = $1`,
        [ids.mainCluster],
    );

    try {
        const scroller = page.locator("main > header + div > div");
        const top = () => scroller.evaluate((node) => node.scrollTop);
        const rows = page.getByRole("row").filter({ hasText: "Scroll" });

        await page.goto("/clusters");
        await expect(rows.first()).toBeVisible();
        await scroller.evaluate((node) => node.scrollTo({ top: 600 }));
        await expect.poll(top).toBe(600);

        await page.getByRole("link", { name: "Projects", exact: true }).first().click();
        await page.waitForURL("**/projects");
        // A reload empties the query cache, so Back has to load the list again.
        await page.reload();
        await expect(page.getByRole("main").getByText("Shop", { exact: true })).toBeVisible();

        hold = true;
        await page.goBack();
        await page.waitForURL("**/clusters");
        await expect(page.getByRole("columnheader", { name: "Name" })).toBeVisible();
        await expect(rows).toHaveCount(0);
        expect(await top()).toBeLessThan(600);

        release();
        await expect(rows.first()).toBeVisible();
        await expect.poll(top).toBe(600);
    } finally {
        await sql("DELETE FROM clusters WHERE name LIKE 'Scroll %'");
    }
});

test("dragging the collapsed rail expands it from the rail width", async ({ page }) => {
    const sidebar = page.locator("[data-slot=sidebar]");
    const handle = page.getByRole("separator", { name: "Resize sidebar" });

    await page.goto(`/projects/${ids.shop}/canvas`);
    await expect(sidebar).toHaveAttribute("data-state", "collapsed");
    await expect(handle).toBeVisible();
    await expect.poll(async () => Math.round((await sidebar.boundingBox())?.width ?? 0)).toBe(64);

    const box = await handle.boundingBox();

    if (!box) throw new Error("Sidebar resize handle has no box");

    const centerX = box.x + box.width / 2;
    await page.mouse.move(centerX, 300);
    await page.mouse.down();
    await page.mouse.move(centerX + 192, 300);
    await expect.poll(async () => Math.round((await sidebar.boundingBox())?.width ?? 0)).toBe(254);
    await page.mouse.up();
    await expect(sidebar).toHaveAttribute("data-state", "expanded");
});

test("a project's sidebar starts collapsed and leaves the other pages' state alone", async ({
    page,
}) => {
    const sidebar = page.locator("[data-slot=sidebar]");
    const toggle = page.locator("main > header").getByRole("button", { name: "Toggle Sidebar" });

    await page.goto("/");
    await expect(sidebar).toHaveAttribute("data-state", "expanded");

    await page.goto(`/projects/${ids.shop}/canvas`);
    await expect(sidebar).toHaveAttribute("data-state", "collapsed");
    await toggle.click();
    await expect(sidebar).toHaveAttribute("data-state", "expanded");
    await toggle.click();
    await expect(sidebar).toHaveAttribute("data-state", "collapsed");

    // The collapsed rail stays visible and interactive.
    await expect.poll(async () => Math.round((await sidebar.boundingBox())?.width ?? 0)).toBe(64);
    await expect(sidebar).toHaveJSProperty("inert", false);
    await page.getByRole("link", { name: "Back to app" }).click();
    await expect(sidebar).toHaveAttribute("data-state", "expanded");

    // Collapsed elsewhere, then opened in a project: still collapsed after a reload.
    await toggle.click();
    await page.goto(`/projects/${ids.shop}/canvas`);
    await toggle.click();
    await expect(sidebar).toHaveAttribute("data-state", "expanded");
    await page.goto("/");
    await expect(sidebar).toHaveAttribute("data-state", "collapsed");
});
