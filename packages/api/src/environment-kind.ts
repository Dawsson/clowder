import type { Database } from "@clowder/db";
import { environments } from "@clowder/db/schema/index";
import { and, eq, isNotNull } from "drizzle-orm";

/** Whether the environment deploys a pull request, which changes what its Compose files publish. */
export async function isPreview(db: Pick<Database, "select">, environmentId: string) {
    const [preview] = await db
        .select({ id: environments.id })
        .from(environments)
        .where(and(eq(environments.id, environmentId), isNotNull(environments.pullRequest)));

    return preview !== undefined;
}
