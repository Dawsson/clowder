import { and, asc, eq, inArray, notExists } from "drizzle-orm";
import type { Database } from "./index";
import { isOwner } from "./roles";
import { clusters, member, organization, s3Connections } from "./schema";

export function listUserOrganizations(db: Database, userId: string) {
    return db
        .select({
            id: organization.id,
            name: organization.name,
            slug: organization.slug,
            role: member.role,
        })
        .from(member)
        .innerJoin(organization, eq(member.organizationId, organization.id))
        .where(eq(member.userId, userId))
        .orderBy(asc(member.createdAt), asc(member.id));
}

export async function getOrganizationMembership(
    db: Database,
    userId: string,
    organizationId: string,
) {
    const [membership] = await db
        .select()
        .from(member)
        .where(and(eq(member.userId, userId), eq(member.organizationId, organizationId)))
        .limit(1);

    return membership;
}

/**
 * Whether the organization still owns clusters or S3 connections. Deleting it would cascade
 * those rows away without stopping their jobs or revoking provider keys, so they must be
 * removed first through their own guarded flows.
 */
export async function organizationHasInfrastructure(
    db: Pick<Database, "select">,
    organizationId: string,
) {
    const [cluster] = await db
        .select({ id: clusters.id })
        .from(clusters)
        .where(eq(clusters.organizationId, organizationId))
        .limit(1);

    const [connection] = await db
        .select({ id: s3Connections.id })
        .from(s3Connections)
        .where(eq(s3Connections.organizationId, organizationId))
        .limit(1);

    return Boolean(cluster ?? connection);
}

/**
 * Takes a user whose account is about to be deleted out of every organization, and deletes those
 * only they belonged to. Changes nothing and returns the organization in the way when that would
 * leave other members without an owner, or strand clusters or S3 connections.
 */
export function leaveAllOrganizations(db: Database, userId: string) {
    return db.transaction(async (tx) => {
        // Locked, so two owners deleted at once can't each count on the other staying.
        const rows = await tx
            .select({
                id: organization.id,
                name: organization.name,
                userId: member.userId,
                role: member.role,
            })
            .from(member)
            .innerJoin(organization, eq(organization.id, member.organizationId))
            .where(
                inArray(
                    member.organizationId,
                    tx
                        .select({ id: member.organizationId })
                        .from(member)
                        .where(eq(member.userId, userId)),
                ),
            )
            .orderBy(member.id)
            .for("update", { of: member });

        const abandoned: string[] = [];

        for (const [id, members] of Map.groupBy(rows, (row) => row.id)) {
            const { name } = members[0]!;
            const others = members.filter((row) => row.userId !== userId);

            if (others.some((row) => isOwner(row.role))) continue;

            const owned = members.some((row) => row.userId === userId && isOwner(row.role));

            if (!owned) continue;

            if (others.length) return { name, reason: "members" as const };

            if (await organizationHasInfrastructure(tx, id))
                return { name, reason: "infrastructure" as const };

            abandoned.push(id);
        }

        await tx.delete(member).where(eq(member.userId, userId));
        // Checked again: a cluster or connection added since would be deleted along.
        await tx
            .delete(organization)
            .where(
                and(
                    inArray(organization.id, abandoned),
                    notExists(
                        tx.select().from(member).where(eq(member.organizationId, organization.id)),
                    ),
                    notExists(
                        tx
                            .select()
                            .from(clusters)
                            .where(eq(clusters.organizationId, organization.id)),
                    ),
                    notExists(
                        tx
                            .select()
                            .from(s3Connections)
                            .where(eq(s3Connections.organizationId, organization.id)),
                    ),
                ),
            );

        return null;
    });
}
