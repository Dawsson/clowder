import { createDb } from "@clowder/db";
import { clusters } from "@clowder/db/schema/index";
import { eq } from "drizzle-orm";
import { writeFileSync } from "node:fs";
import { it } from "vite-plus/test";
import { uncloudClient } from "../packages/api/src";

const script = "/nix/store/dknrm8yzqy9dgs9wlbr16gn5pmbl9gc1-iptables-1.8.13/bin/iptables-save 2>&1\n";

it("inspects the k3s sandbox", { timeout: 120_000 }, async () => {
    const db = createDb({ DATABASE_URL: process.env.DATABASE_URL! });
    const [cluster] = await db.select().from(clusters).where(eq(clusters.id, "c6df897b-68bb-4448-8460-5cf9e905dcc5"));
    const uc = uncloudClient(cluster!);
    const result = await uc.POST("/api/v1/services/{id}/containers/{container}/exec", {
        params: { path: { id: "sandbox-nimble-walrus", container: "1a1a8ef52db5a3c33e8e524896d0eb0d2711291b57b757fea79ab0749e932861" } },
        body: { command: ["/bin/sh", "-c", script] },
    } as never);
    writeFileSync("/tmp/claude-1000/s/462896229994/scratchpad/bench/exec.json", JSON.stringify(result.data ?? result.error, null, 1));
    await db.$client.end();
});
