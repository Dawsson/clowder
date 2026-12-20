import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import type { Database } from "@clowder/db";
import { auditText, finishAudit, startAudit } from "@clowder/db/audit";
import type { AuditAction } from "@clowder/db/audit-actions";
import {
    deleteEmptyOrganizations,
    listSolelyOwnedOrganizations,
    organizationHasInfrastructure,
} from "@clowder/db/organizations";
import { user } from "@clowder/db/schema/auth";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { CLIENT_IP_HEADER } from "./client-ip";

// Better Auth's admin endpoints that change something.
const actions = {
    "/admin/create-user": "user.create",
    "/admin/update-user": "user.update",
    "/admin/set-role": "user.set_role",
    "/admin/set-user-password": "user.set_password",
    "/admin/ban-user": "user.ban",
    "/admin/unban-user": "user.unban",
    "/admin/revoke-user-sessions": "user.sign_out",
    "/admin/impersonate-user": "user.impersonate",
    "/admin/remove-user": "user.delete",
} satisfies Record<string, AuditAction>;

const adminPath = z.enum(
    // SAFETY: Object.keys returns exactly the keys of this literal.
    Object.keys(actions) as [keyof typeof actions, ...(keyof typeof actions)[]],
);

const role = z
    .union([z.string(), z.array(z.string()).transform((roles) => roles.join(","))])
    .transform(auditText)
    .optional()
    .catch(undefined);

// Hooks run before Better Auth validates the body. It coerces the id, so this must too.
const bodySchema = z
    .object({
        userId: z.coerce.string().transform(auditText).optional().catch(undefined),
        email: z.string().transform(auditText).optional().catch(undefined),
        role,
        data: z.object({ role }).optional().catch(undefined),
    })
    .catch({});

/** Better Auth stores several roles comma-separated. */
function isAdmin(roles: string | null | undefined) {
    return (roles ?? "").split(",").some((item) => item.trim() === "admin");
}

const hookContext = z.object({
    adminAuditIds: z.array(z.number()),
    emptyOrganizationIds: z.array(z.string()),
});

/**
 * The organizations that go away with a user: theirs alone and empty. Refuses when deleting the
 * user would strand other members or running infrastructure.
 */
async function organizationsToDelete(database: Database, userId: string) {
    const owned = await listSolelyOwnedOrganizations(database, userId);

    for (const { id, name, hasOtherMembers } of owned) {
        if (hasOtherMembers)
            throw new APIError("BAD_REQUEST", {
                message: `They are the only owner of ${name}. Make another member an owner first.`,
            });

        if (await organizationHasInfrastructure(database, id))
            throw new APIError("BAD_REQUEST", {
                message: `${name} belongs only to them and still has clusters or S3 connections. Delete those first.`,
            });
    }

    return owned.map(({ id }) => id);
}

/**
 * Guards and records what instance admins do to accounts. Better Auth already refuses banning or
 * deleting yourself; refusing to demote yourself too means an install always keeps an admin.
 */
export function instanceAdminPlugin(database: Database) {
    return {
        id: "clowder-instance-admin",
        hooks: {
            before: [
                {
                    matcher: (ctx) => adminPath.safeParse(ctx.path).success,
                    handler: createAuthMiddleware(async (ctx) => {
                        const path = adminPath.parse(ctx.path);
                        const session = await getSessionFromCtx(ctx);

                        // Better Auth refuses these itself.
                        if (!session || !isAdmin(session.user.role)) return;

                        const body = bodySchema.parse(ctx.body);
                        const newRole = body.role ?? body.data?.role;

                        if (
                            body.userId === session.user.id &&
                            newRole !== undefined &&
                            !isAdmin(newRole)
                        )
                            throw new APIError("BAD_REQUEST", {
                                message: "Ask another instance admin to remove your admin role.",
                            });

                        const emptyOrganizationIds =
                            path === "/admin/remove-user" && body.userId !== session.user.id
                                ? await organizationsToDelete(database, body.userId ?? "")
                                : [];

                        const [target] = await database
                            .select({ email: user.email })
                            .from(user)
                            .where(eq(user.id, body.userId ?? ""));

                        const adminAuditIds = await startAudit(
                            database,
                            {
                                organizationId: null,
                                actorType: "user",
                                actorId: session.user.id,
                                actorName: session.user.name,
                                actorEmail: session.user.email,
                                ipAddress: ctx.headers?.get(CLIENT_IP_HEADER),
                                action: actions[path],
                                targetType: "user",
                                details: newRole ? { role: newRole } : null,
                            },
                            [{ id: body.userId, name: target?.email ?? body.email }],
                        );

                        return { context: { adminAuditIds, emptyOrganizationIds } };
                    }),
                },
            ],
            after: [
                {
                    matcher: (ctx) => adminPath.safeParse(ctx.path).success,
                    handler: createAuthMiddleware(async (ctx) => {
                        // Set by the hook above.
                        const { data } = hookContext.safeParse(ctx);

                        if (!data) return;

                        const { returned } = ctx.context;

                        if (returned instanceof APIError) {
                            await finishAudit(
                                database,
                                data.adminAuditIds,
                                String(returned.status),
                            );

                            return;
                        }

                        await finishAudit(database, data.adminAuditIds, null);

                        if (data.emptyOrganizationIds.length)
                            await deleteEmptyOrganizations(database, data.emptyOrganizationIds);
                    }),
                },
            ],
        },
    } satisfies BetterAuthPlugin;
}
