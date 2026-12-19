import { ORPCError } from "@orpc/server";
import type { Database } from "@clowder/db";
import { clusters, environments, projects, resources } from "@clowder/db/schema/index";
import { and, eq, sql, type SQL } from "drizzle-orm";
import * as v from "valibot";
import { removeResources } from "./resources/removal";
import { removeVolumeCards } from "./routers/volumes";

/** Which of the project's environments; production, which has the project's id, when left out. */
export const environmentIdInput = v.optional(v.pipe(v.string(), v.uuid()));

/** A Kubernetes namespace of the user's own; one is generated when left out. */
export const namespaceInput = v.optional(
    v.pipe(
        v.string(),
        v.trim(),
        v.maxLength(63),
        v.regex(/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/u, "Use lowercase letters, digits and dashes."),
        v.check(
            (name) => !/^(kube|clowder)-/u.test(name),
            "Namespaces starting with kube- or clowder- are reserved.",
        ),
    ),
);

/**
 * Checks a new environment on the cluster can take `namespace`: each has its own, since copies
 * keep their object names. Run in the transaction that saves it, which holds the lock until then.
 */
export async function assertNamespaceFree(
    tx: Pick<Database, "select" | "execute">,
    clusterId: string,
    namespace: string,
) {
    const [cluster] = await tx
        .select({ kind: clusters.kind })
        .from(clusters)
        .where(eq(clusters.id, clusterId));

    if (cluster?.kind !== "kubernetes")
        throw new ORPCError("BAD_REQUEST", {
            message: "Only Kubernetes clusters have namespaces.",
        });

    await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${`clowder/namespace/${clusterId}`}, 0))`,
    );

    const [taken] = await tx
        .select({ project: projects.name, environment: environments.name })
        .from(environments)
        .innerJoin(projects, eq(projects.id, environments.projectId))
        .where(and(eq(projects.clusterId, clusterId), eq(environments.namespace, namespace)));

    if (taken)
        throw new ORPCError("CONFLICT", {
            message: `"${taken.project}" already uses the namespace "${namespace}" for ${taken.environment}.`,
        });
}

/** The environment's id once it is known to belong to `projectId`, whose access the caller checked. */
export async function projectEnvironment(
    db: Pick<Database, "select">,
    projectId: string,
    environmentId: string | undefined,
) {
    const [environment] = await db
        .select({ id: environments.id })
        .from(environments)
        .where(
            and(
                eq(environments.id, environmentId ?? projectId),
                eq(environments.projectId, projectId),
            ),
        );

    if (!environment) throw new ORPCError("NOT_FOUND", { message: "Environment not found." });

    return environment.id;
}

/**
 * Removes every resource `scope` selects from the cluster, for deleting a project or an
 * environment. Volume cards refuse it, unless `deleteVolumes` deletes them and their data too,
 * once the services that used them are gone.
 */
export async function removeAllResources(
    tx: Parameters<typeof removeResources>[0],
    clusterId: string,
    scope: SQL | undefined,
    deleteVolumes: boolean,
) {
    const owned = await tx.select().from(resources).where(scope).for("update");

    // Without `deleteVolumes`, removeResources refuses the cards.
    await removeResources(
        tx,
        clusterId,
        owned.filter((resource) => !deleteVolumes || resource.type !== "volume"),
        deleteVolumes,
    );

    if (!deleteVolumes) return;

    // Includes the cards removeResources just left for the volumes it kept.
    const cards = await tx
        .select({ id: resources.id })
        .from(resources)
        .where(and(scope, eq(resources.type, "volume")));

    // Their workloads were only just deleted, so their pods may still mount them.
    await removeVolumeCards(
        tx,
        cards.map((card) => card.id),
        60_000,
    );
}
