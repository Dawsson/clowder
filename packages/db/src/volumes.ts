import { and, eq, inArray } from "drizzle-orm";
import { deleteEmptyGroups } from "./groups";
import type { Database } from "./index";
import { resources, volumes } from "./schema";

type Transaction = Pick<Database, "insert" | "update">;

/** Where a volume card goes: beside the resource that used the volume. */
type CardOwner = Pick<typeof resources.$inferSelect, "projectId" | "environmentId" | "groupId">;

/** Puts a volume nothing uses on the canvas as a card of its own, where its owner's card was. */
export async function addVolumeCard(
    tx: Transaction,
    owner: CardOwner,
    volumeId: string,
    name: string,
) {
    const resourceId = crypto.randomUUID();
    const { projectId, environmentId, groupId } = owner;

    await tx
        .insert(resources)
        .values({ id: resourceId, name, type: "volume", projectId, environmentId, groupId });
    await tx.update(volumes).set({ resourceId }).where(eq(volumes.id, volumeId));
}

/**
 * Tracks PersistentVolumeClaims a resource left in `namespace` (it was deleted, or its manifests
 * dropped them) as volume cards in its project, named `<namespace>/<claim>` so they can't clash
 * with a Docker volume. A claim that already has a card keeps it.
 */
export async function keepClaims(
    tx: Transaction,
    clusterId: string,
    owner: CardOwner,
    namespace: string,
    claims: string[],
) {
    for (const claim of claims) {
        const [volume] = await tx
            .insert(volumes)
            .values({ id: crypto.randomUUID(), clusterId, name: `${namespace}/${claim}` })
            .onConflictDoNothing()
            .returning({ id: volumes.id });

        if (volume) await addVolumeCard(tx, owner, volume.id, claim);
    }
}

/** Forgets the cards of claims a resource's manifests define again; the claims stay on the cluster. */
export async function dropClaimCards(
    tx: Pick<Database, "delete" | "select">,
    clusterId: string,
    projectId: string,
    namespace: string,
    claims: string[],
) {
    if (!claims.length) return;

    const dropped = await tx
        .delete(volumes)
        .where(
            and(
                eq(volumes.clusterId, clusterId),
                inArray(
                    volumes.name,
                    claims.map((claim) => `${namespace}/${claim}`),
                ),
            ),
        )
        .returning({ resourceId: volumes.resourceId });

    const cards = dropped.flatMap((volume) => (volume.resourceId ? [volume.resourceId] : []));

    if (!cards.length) return;

    await tx.delete(resources).where(inArray(resources.id, cards));
    await deleteEmptyGroups(tx, [projectId]);
}
