import { ORPCError } from "@orpc/server";
import type { Database } from "@clowder/db";
import {
    clusters,
    deployments,
    projects,
    resourceDeploymentInputs,
    resources,
} from "@clowder/db/schema/index";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import * as v from "valibot";

import { composeConfigFiles } from "@clowder/uncloud/compose";
import { organizationProcedure } from "../..";
import { getBoundGitRepository } from "../connections";
import { composeResourceTypes } from "../../databases";
import { readComposeConfigFiles } from "../../resources/deployment";
import { removeResources } from "../../resources/removal";
import { editableResource } from "./access";

type ConfigRow = Pick<
    typeof resources.$inferSelect,
    "spec" | "draftSpec" | "gitSource" | "gitConnectionId"
>;

/** The branch's config files for a resource, or null when Git can't be read. */
async function branchConfigFiles(db: Database, organizationId: string, row: ConfigRow) {
    const { gitSource } = row;

    if (!gitSource) return null;

    const compose = row.spec ?? row.draftSpec ?? "";

    if (composeConfigFiles(compose).length === 0) return {};

    try {
        const repo = await getBoundGitRepository(
            db,
            organizationId,
            row.gitConnectionId,
            gitSource.repositoryUrl,
            gitSource.branch,
        );

        return await readComposeConfigFiles(repo, gitSource, compose);
    } catch {
        // Best effort: without the branch baseline, keep the last deployed files as overrides.
        return null;
    }
}

export const resourceDiscardRouter = {
    /**
     * Railway's "Discard" on staged changes: each resource goes back to what it last deployed
     * with, and one that never deployed is removed. Done together, because one canvas edit can
     * span resources (a service moved out of a group changes both).
     */
    discardChanges: organizationProcedure
        .input(
            v.object({
                projectId: v.pipe(v.string(), v.uuid()),
                resourceIds: v.pipe(
                    v.array(v.pipe(v.string(), v.uuid())),
                    v.minLength(1),
                    v.maxLength(200),
                ),
            }),
        )
        .handler(async ({ context: { db, organizationId }, input }) => {
            // Read the branch baseline before locking rows, to tell deployed overrides from branch files.
            const candidates = await db
                .select({
                    id: resources.id,
                    spec: resources.spec,
                    draftSpec: resources.draftSpec,
                    draftConfigFiles: resources.draftConfigFiles,
                    gitSource: resources.gitSource,
                    gitConnectionId: resources.gitConnectionId,
                })
                .from(resources)
                .innerJoin(projects, eq(resources.projectId, projects.id))
                .innerJoin(clusters, eq(projects.clusterId, clusters.id))
                .where(
                    and(
                        inArray(resources.id, input.resourceIds),
                        eq(resources.projectId, input.projectId),
                        eq(clusters.organizationId, organizationId),
                        editableResource,
                    ),
                );

            const branchFiles = new Map<string, Record<string, string>>();

            await Promise.all(
                candidates
                    .filter(
                        (row) =>
                            row.gitSource &&
                            row.spec?.trim() &&
                            Object.keys(row.draftConfigFiles ?? {}).length > 0,
                    )
                    .map(async (row) => {
                        const files = await branchConfigFiles(db, organizationId, row);

                        if (files) branchFiles.set(row.id, files);
                    }),
            );

            return db.transaction(async (tx) => {
                const [project] = await tx
                    .select({ clusterId: projects.clusterId })
                    .from(projects)
                    .innerJoin(clusters, eq(projects.clusterId, clusters.id))
                    .where(
                        and(
                            eq(projects.id, input.projectId),
                            eq(clusters.organizationId, organizationId),
                        ),
                    )
                    .limit(1);

                if (!project) throw new ORPCError("NOT_FOUND", { message: "Project not found." });

                const rows = await tx
                    .select()
                    .from(resources)
                    .where(
                        and(
                            inArray(resources.id, input.resourceIds),
                            eq(resources.projectId, input.projectId),
                            editableResource,
                        ),
                    )
                    .for("update");

                if (rows.length !== new Set(input.resourceIds).size)
                    throw new ORPCError("NOT_FOUND", { message: "Resource not found." });

                // A bucket or sandbox is never deployed from a draft, so its only staged change is a deletion.
                const buckets = rows.filter(
                    (row) => row.type === "bucket" || row.type === "sandbox",
                );

                if (buckets.length)
                    await tx
                        .update(resources)
                        .set({ pendingDelete: false })
                        .where(
                            inArray(
                                resources.id,
                                buckets.map((row) => row.id),
                            ),
                        );

                // Manifests revert the same way: their spec and env are restored as text.
                const compose = rows.filter(
                    (row) =>
                        row.type === "manifests" ||
                        composeResourceTypes.some((type) => type === row.type),
                );

                const drafts = compose.filter((row) => !row.spec?.trim());

                const live = compose.filter((row) => row.spec?.trim());

                for (const row of live) {
                    const [last] = await tx
                        .select({
                            env: resourceDeploymentInputs.env,
                            prefix: resourceDeploymentInputs.prefix,
                            configFiles: resourceDeploymentInputs.configFiles,
                        })
                        .from(deployments)
                        .innerJoin(
                            resourceDeploymentInputs,
                            eq(resourceDeploymentInputs.deploymentId, deployments.id),
                        )
                        .where(
                            and(
                                eq(deployments.resourceId, row.id),
                                eq(deployments.name, "DeployResource"),
                                eq(deployments.status, "ready"),
                            ),
                        )
                        .orderBy(
                            sql`${deployments.finishedAt} desc nulls last`,
                            desc(deployments.createdAt),
                        )
                        .limit(1);

                    // Deploys before inputs were recorded only know their Compose; keep the rest.
                    const settings = last
                        ? sql`coalesce(${resources.settings}, '{}'::jsonb) || jsonb_build_object('env', ${last.env}::text, 'prefixNames', ${last.prefix !== ""}::boolean)`
                        : resources.settings;

                    const [attempt] = await tx
                        .select({ configFiles: resourceDeploymentInputs.configFiles })
                        .from(deployments)
                        .innerJoin(
                            resourceDeploymentInputs,
                            eq(resourceDeploymentInputs.deploymentId, deployments.id),
                        )
                        .where(
                            and(
                                eq(deployments.resourceId, row.id),
                                eq(deployments.name, "DeployResource"),
                                ne(deployments.status, "cancelled"),
                            ),
                        )
                        .orderBy(desc(deployments.createdAt))
                        .limit(1);

                    const shipped = last?.configFiles ?? {};
                    const attempted = attempt?.configFiles ?? {};
                    const committed = branchFiles.get(row.id);

                    const restored = Object.fromEntries(
                        Object.keys(row.draftConfigFiles ?? {}).flatMap((file) => {
                            const value = shipped[file];

                            if (value === undefined) return [];

                            // Keep a key when the branch differs from the last deploy, or an active
                            // attempt shipped something else the stage has to undo.
                            if (committed?.[file] === value && attempted[file] === value) return [];

                            return [[file, value]];
                        }),
                    );

                    await tx
                        .update(resources)
                        .set({
                            draftSpec: row.spec,
                            draftConfigFiles: Object.keys(restored).length ? restored : null,
                            settings,
                            pendingDelete: false,
                        })
                        .where(eq(resources.id, row.id));
                }

                // Never deployed, so nothing runs for it: discarding the change removes it. Live
                // resources are restored first, so their staged references to a draft don't block it.
                await removeResources(tx, project.clusterId, drafts);

                return { restored: live.length, removed: drafts.length };
            });
        }),
};
