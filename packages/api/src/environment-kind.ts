import { ORPCError } from "@orpc/server";
import type { Database } from "@clowder/db";
import { environments } from "@clowder/db/schema/index";
import { environmentNamespace } from "@clowder/kubernetes/manifests";
import { and, eq, inArray, isNotNull } from "drizzle-orm";

/** Whether the environment deploys a pull request, which changes what its Compose files publish. */
export async function isPreview(db: Pick<Database, "select">, environmentId: string) {
    const [preview] = await db
        .select({ id: environments.id })
        .from(environments)
        .where(and(eq(environments.id, environmentId), isNotNull(environments.pullRequest)));

    return preview !== undefined;
}

/** The Kubernetes namespace each environment deploys into, by environment id. */
export async function namespacesOf(db: Pick<Database, "select">, environmentIds: string[]) {
    const rows = await db
        .select({ id: environments.id, namespace: environments.namespace })
        .from(environments)
        .where(inArray(environments.id, environmentIds));

    return new Map(rows.map((row) => [row.id, environmentNamespace(row.id, row.namespace)]));
}

/** The Kubernetes namespace one environment deploys into. */
export async function namespaceOf(db: Pick<Database, "select">, environmentId: string) {
    const namespace = (await namespacesOf(db, [environmentId])).get(
        // PostgreSQL returns ids in lowercase, whatever case the caller used.
        environmentId.toLowerCase(),
    );

    if (!namespace) throw new ORPCError("NOT_FOUND", { message: "Environment not found." });

    return namespace;
}
