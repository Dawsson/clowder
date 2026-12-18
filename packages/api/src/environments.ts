import { ORPCError } from "@orpc/server";
import type { Database } from "@clowder/db";
import { environments, resources } from "@clowder/db/schema/index";
import { and, eq, type SQL } from "drizzle-orm";
import * as v from "valibot";
import { removeResources } from "./resources/removal";
import { removeVolumeCards } from "./routers/volumes";

/** Which of the project's environments; production, which has the project's id, when left out. */
export const environmentIdInput = v.optional(v.pipe(v.string(), v.uuid()));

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
