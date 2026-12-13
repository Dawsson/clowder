import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { createRouterClient } from "@orpc/server";
import { createDb } from "@clowder/db";
import {
    clusters,
    deployments,
    projects,
    resourceDeploymentInputs,
    resources,
} from "@clowder/db/schema/index";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Context } from "../../packages/api/src/context";
import { resourcesRouter } from "../../packages/api/src/routers/resources";
import { dropTestDatabase } from "../database";
import { insertUserWithOrganization } from "../users";

describe("Variables encrypted at rest (PostgreSQL)", () => {
    const databaseName = `clowder_variables_${randomUUID().replaceAll("-", "")}`;
    const clusterId = randomUUID();
    const projectId = randomUUID();
    const resourceId = randomUUID();
    const client = createRouterClient(resourcesRouter, { context: () => context });

    let admin: ReturnType<typeof createDb>;
    let db: ReturnType<typeof createDb>;
    let context: Context;

    // What a database dump would show.
    async function storedEnv() {
        const { rows } = await db.$client.query<{ env: string }>(
            "SELECT settings->>'env' AS env FROM resources WHERE id = $1",
            [resourceId],
        );

        return rows[0]?.env;
    }

    beforeAll(async () => {
        admin = createDb({ DATABASE_URL: process.env.DATABASE_URL! });
        await admin.$client.query(`CREATE DATABASE "${databaseName}"`);
        const url = new URL(process.env.DATABASE_URL!);
        url.pathname = `/${databaseName}`;
        db = createDb({ DATABASE_URL: url.toString() });
        await migrate(db, { migrationsFolder: resolve("packages/db/src/migrations") });

        const organizationId = await insertUserWithOrganization(
            db,
            "owner",
            "Owner",
            "owner@example.test",
        );

        // SAFETY: these procedures read only identity and active organization from the session.
        context = {
            db,
            session: { user: { id: "owner" }, session: { activeOrganizationId: organizationId } },
        } as Context;
        await db.insert(clusters).values({
            id: clusterId,
            name: "Cluster",
            organizationId,
            sidecarUrl: "http://sidecar.test",
            sidecarToken: "token",
        });
        await db.insert(projects).values({ id: projectId, clusterId, name: "Shop" });
        // Saved before encryption: plain text, read back as it is.
        await db.$client.query(
            `INSERT INTO resources (id, project_id, name, slug, spec, settings, created_at, updated_at)
             VALUES ($1, $2, 'web', 'web-k3f9x2', 'services: {}', '{"env": "LEGACY=1\\n", "prefixNames": true}', now(), now())`,
            [resourceId, projectId],
        );
    });

    beforeEach(() => {
        vi.stubEnv("APP_SECRET", "a".repeat(64));
    });

    afterAll(async () => {
        vi.unstubAllEnvs();
        await db.$client.end();
        await dropTestDatabase(admin, databaseName);
        await admin.$client.end();
    });

    it("reads Variables saved before encryption", async () => {
        const resource = await client.getResource({ projectId, resourceId });

        expect(resource.settings).toMatchObject({ env: "LEGACY=1\n", prefixNames: true });
    });

    it("stores saved Variables encrypted and returns them in plain text", async () => {
        const saved = await client.updateVariables({
            projectId,
            resourceId,
            env: "DB_PASSWORD=hunter2\n",
            expectedEnv: "LEGACY=1\n",
        });

        expect(saved.settings).toMatchObject({ env: "DB_PASSWORD=hunter2\n", prefixNames: true });
        expect(await storedEnv()).toMatch(/^enc:v1:/u);
        expect(await storedEnv()).not.toContain("hunter2");
        expect((await client.getResource({ projectId, resourceId })).settings).toMatchObject({
            env: "DB_PASSWORD=hunter2\n",
        });
    });

    it("encrypts Variables that look encrypted already", async () => {
        const env = "enc:v1:not-really\n";

        await client.updateVariables({ projectId, resourceId, env });

        expect(await storedEnv()).not.toBe(env);
        expect((await client.getResource({ projectId, resourceId })).settings).toMatchObject({
            env,
        });
        await client.updateVariables({ projectId, resourceId, env: "DB_PASSWORD=hunter2\n" });
    });

    it("still refuses a save over Variables that changed meanwhile", async () => {
        await expect(
            client.updateVariables({
                projectId,
                resourceId,
                env: "X=1\n",
                expectedEnv: "STALE=1\n",
            }),
        ).rejects.toMatchObject({ code: "CONFLICT" });
        expect((await client.getResource({ projectId, resourceId })).settings).toMatchObject({
            env: "DB_PASSWORD=hunter2\n",
        });
    });

    it("encrypts each deployment's copy of the Variables", async () => {
        const deploymentId = randomUUID();

        await db.insert(deployments).values({
            id: deploymentId,
            clusterId,
            resourceId,
            name: "DeployResource",
            jobId: deploymentId,
            status: "ready",
        });
        await db
            .insert(resourceDeploymentInputs)
            .values({ deploymentId, prefix: "web-k3f9x2", env: "DB_PASSWORD=hunter2\n" });

        const { rows } = await db.$client.query<{ env: string }>(
            "SELECT env FROM resource_deployment_inputs WHERE deployment_id = $1",
            [deploymentId],
        );

        expect(rows[0]?.env).toMatch(/^enc:v1:/u);

        const [copy] = await db
            .select({ env: resourceDeploymentInputs.env })
            .from(resourceDeploymentInputs)
            .where(eq(resourceDeploymentInputs.deploymentId, deploymentId));

        expect(copy?.env).toBe("DB_PASSWORD=hunter2\n");

        // The deployed copy decrypts through the graph's subqueries, so nothing shows as undeployed.
        const graph = await client.getProjectGraph({ projectId });

        expect(graph.resources.find(({ id }) => id === resourceId)?.changed).toBe(false);
        expect((await client.getPendingChanges({ projectId, resourceId })).env).toEqual({
            live: "DB_PASSWORD=hunter2\n",
            next: "DB_PASSWORD=hunter2\n",
        });
    });

    it("keeps other settings writable without touching the Variables", async () => {
        await db
            .update(resources)
            .set({ settings: { env: "A=1\n", prefixNames: false } })
            .where(eq(resources.id, resourceId));

        expect(await storedEnv()).toMatch(/^enc:v1:/u);
        expect((await client.getResource({ projectId, resourceId })).settings).toEqual({
            env: "A=1\n",
            prefixNames: false,
        });
    });

    it("reads settings without a string env as they are", async () => {
        const id = randomUUID();

        await db.$client.query(
            `INSERT INTO resources (id, project_id, name, slug, spec, settings, created_at, updated_at)
             VALUES ($1, $2, 'odd', 'odd-p2m8q4', 'services: {}', '{"env": null, "prefixNames": true}', now(), now())`,
            [id, projectId],
        );

        expect((await client.getResource({ projectId, resourceId: id })).settings).toEqual({
            env: null,
            prefixNames: true,
        });
    });
});
