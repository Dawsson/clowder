import {
    and,
    count,
    desc,
    eq,
    gt,
    ilike,
    inArray,
    isNotNull,
    isNull,
    lt,
    max,
    ne,
    notExists,
    or,
    sql,
    type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "./index";
import { isOwner } from "./roles";
import {
    auditLogs,
    clusters,
    deployments,
    member,
    organization,
    projects,
    resources,
    user,
} from "./schema";

// What instance admins see: everything on the install, across organizations. Names and statuses
// only, because an instance admin isn't a member of every organization.

type Page = { q?: string; limit: number; offset: number };

const contains = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

export async function countInstance(db: Database) {
    const [users, organizations, clusterCount, resourceCount] = await Promise.all([
        db.$count(user),
        db.$count(organization),
        db.$count(clusters),
        db.$count(resources),
    ]);

    return { users, organizations, clusters: clusterCount, resources: resourceCount };
}

/** Deployments that failed, or never left the queue, and that nothing newer has replaced. */
export function listTroubledDeployments(db: Database, limit: number) {
    const newer = alias(deployments, "newer");

    const newerWith = (sameResource: SQL | undefined) =>
        db
            .select({ id: newer.id })
            .from(newer)
            .where(
                and(
                    sameResource,
                    eq(newer.clusterId, deployments.clusterId),
                    eq(newer.name, deployments.name),
                    gt(newer.createdAt, deployments.createdAt),
                ),
            );

    return db
        .select({
            id: deployments.id,
            name: deployments.name,
            status: deployments.status,
            createdAt: deployments.createdAt,
            resourceName: resources.name,
            clusterName: clusters.name,
            organizationId: organization.id,
            organizationName: organization.name,
        })
        .from(deployments)
        .innerJoin(clusters, eq(clusters.id, deployments.clusterId))
        .innerJoin(organization, eq(organization.id, clusters.organizationId))
        .leftJoin(resources, eq(resources.id, deployments.resourceId))
        .where(
            and(
                or(
                    eq(deployments.status, "failed"),
                    and(
                        eq(deployments.status, "queued"),
                        lt(deployments.createdAt, sql`now() - interval '10 minutes'`),
                    ),
                ),
                // A server that was given up on is no longer waiting for anyone.
                or(ne(deployments.name, "AddMachine"), isNotNull(clusters.pendingMachine)),
                // Two checks, because an index serves "=" and "is null" but not "is not distinct from".
                notExists(newerWith(eq(newer.resourceId, deployments.resourceId))),
                notExists(newerWith(and(isNull(deployments.resourceId), isNull(newer.resourceId)))),
            ),
        )
        .orderBy(desc(deployments.createdAt))
        .limit(limit);
}

export async function listInstanceUsers(
    db: Database,
    { q, filter, limit, offset }: Page & { filter?: "admins" | "banned" },
) {
    const where: SQL | undefined = and(
        q ? or(ilike(user.name, contains(q)), ilike(user.email, contains(q))) : undefined,
        filter === "admins" ? eq(user.role, "admin") : undefined,
        filter === "banned" ? eq(user.banned, true) : undefined,
    );

    const [users, total] = await Promise.all([
        db
            .select({
                id: user.id,
                name: user.name,
                email: user.email,
                image: user.image,
                role: user.role,
                banned: user.banned,
                createdAt: user.createdAt,
            })
            .from(user)
            .where(where)
            .orderBy(desc(user.createdAt), user.id)
            .limit(limit)
            .offset(offset),
        db.$count(user, where),
    ]);

    const memberships = await db
        .select({ userId: member.userId, name: organization.name })
        .from(member)
        .innerJoin(organization, eq(organization.id, member.organizationId))
        .where(
            inArray(
                member.userId,
                users.map(({ id }) => id),
            ),
        )
        .orderBy(organization.name);

    const byUser = Map.groupBy(memberships, ({ userId }) => userId);

    return {
        items: users.map(({ role, banned, ...account }) => ({
            ...account,
            isAdmin: role === "admin",
            isBanned: banned === true,
            organizations: (byUser.get(account.id) ?? []).map(({ name }) => name),
        })),
        total,
    };
}

export async function listInstanceOrganizations(db: Database, { q, limit, offset }: Page) {
    const where = q
        ? or(ilike(organization.name, contains(q)), ilike(organization.slug, contains(q)))
        : undefined;

    const [organizations, total] = await Promise.all([
        db
            .select({
                id: organization.id,
                name: organization.name,
                logo: organization.logo,
                createdAt: organization.createdAt,
            })
            .from(organization)
            .where(where)
            .orderBy(desc(organization.createdAt), organization.id)
            .limit(limit)
            .offset(offset),
        db.$count(organization, where),
    ]);

    const ids = organizations.map(({ id }) => id);

    const [members, clusterCounts, resourceCounts, activity] = await Promise.all([
        db
            .select({
                organizationId: member.organizationId,
                role: member.role,
                email: user.email,
            })
            .from(member)
            .innerJoin(user, eq(user.id, member.userId))
            .where(inArray(member.organizationId, ids)),
        db
            .select({ organizationId: clusters.organizationId, count: count() })
            .from(clusters)
            .where(inArray(clusters.organizationId, ids))
            .groupBy(clusters.organizationId),
        db
            .select({ organizationId: clusters.organizationId, count: count() })
            .from(resources)
            .innerJoin(projects, eq(projects.id, resources.projectId))
            .innerJoin(clusters, eq(clusters.id, projects.clusterId))
            .where(inArray(clusters.organizationId, ids))
            .groupBy(clusters.organizationId),
        db
            .select({ organizationId: auditLogs.organizationId, at: max(auditLogs.createdAt) })
            .from(auditLogs)
            .where(inArray(auditLogs.organizationId, ids))
            .groupBy(auditLogs.organizationId),
    ]);

    const membersOf = Map.groupBy(members, ({ organizationId }) => organizationId);
    const clustersOf = new Map(clusterCounts.map((row) => [row.organizationId, row.count]));
    const resourcesOf = new Map(resourceCounts.map((row) => [row.organizationId, row.count]));
    const activityOf = new Map(activity.map((row) => [row.organizationId, row.at]));

    return {
        items: organizations.map((item) => {
            const everyone = membersOf.get(item.id) ?? [];

            return {
                ...item,
                owners: everyone.flatMap(({ role, email }) => (isOwner(role) ? [email] : [])),
                members: everyone.length,
                clusters: clustersOf.get(item.id) ?? 0,
                resources: resourcesOf.get(item.id) ?? 0,
                lastActiveAt: activityOf.get(item.id) ?? null,
            };
        }),
        total,
    };
}
