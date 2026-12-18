import { expect, test } from "@playwright/test";
import { rpc } from "./fixtures";

test("the details panel's divider resizes, cancels, fills the canvas and closes it", async ({
    page,
}) => {
    await page.goto("/projects");

    const cluster = await rpc(page, "cluster/createCluster", {
        name: `Panel cluster ${Date.now()}`,
        sidecarUrl: process.env.E2E_SIDECAR_URL!,
        sidecarToken: "e2e-token",
    });

    const { id: projectId } = await rpc(page, "projects/createProject", {
        name: `Panel ${Date.now()}`,
        clusterId: cluster.id,
    });

    const { id } = await rpc(page, "resources/createResource", {
        projectId,
        name: "api",
        type: "compose",
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/projects/${projectId}/canvas?node=${id}`);

    const panel = page.getByRole("complementary", { name: "api details" });
    const divider = page.getByRole("separator", { name: "Resize details panel" });
    const width = async () => Math.round((await panel.boundingBox())?.width ?? 0);
    const left = async () => Math.round((await panel.boundingBox())?.x ?? 0);
    await expect.poll(width).toBe(904);

    const right = await panel.boundingBox().then((box) => box!.x + box!.width);

    const grab = async () => {
        const box = (await divider.boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, 400);
        await page.mouse.down();
    };

    await grab();
    await page.mouse.move(right - 600, 400);
    await expect.poll(width).toBeLessThan(610);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect.poll(width).toBe(904);

    // Past the minimum it slides out, and comes back as long as the pointer holds it.
    await grab();
    await page.mouse.move(right - 200, 400);
    await expect.poll(left).toBeGreaterThanOrEqual(Math.round(right));
    await expect(divider).toHaveAttribute("aria-valuetext", "Closed");
    await expect(divider).toHaveAttribute("aria-valuenow", "0");
    await page.mouse.move(right - 600, 400);
    await expect.poll(left).toBeLessThan(right - 590);
    await page.mouse.up();
    const chosen = await width();
    expect(Math.abs(chosen - 600)).toBeLessThanOrEqual(3);

    await page.reload();
    await expect.poll(width).toBe(chosen);

    await divider.press("ArrowLeft");
    await expect.poll(width).toBe(chosen + 12);
    await divider.press("Home");
    await expect.poll(width).toBe(480);
    await divider.press("End");
    await expect(divider).toHaveAttribute("aria-valuetext", "Full width");
    await divider.dblclick();
    await expect.poll(width).toBe(904);

    await grab();
    await page.mouse.move(right - 200, 400);
    await page.mouse.up();
    await expect(panel).toHaveCount(0);
    await expect(page).not.toHaveURL(/node=/u);
});
