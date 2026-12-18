import { ORPCError } from "@orpc/server";
import type { Database } from "@clowder/db";
import {
    clusters,
    gitConnections,
    projects,
    resources,
    type DeploymentMetadata,
    type ResourceGitSource,
} from "@clowder/db/schema/index";
import { queueResourceDeployment } from "@clowder/workflows/runtime";
import { and, eq, sql } from "drizzle-orm";

import { type GitFileSnapshot, readGitHead, readGitSources } from "./index";
import { syncPreviews } from "./previews";
import {
    deploymentSource,
    insertResourceDeployment,
    readComposeConfigFiles,
} from "../resources/deployment";
import { getBoundGitRepository } from "../routers/connections";

type Watched = {
    resource: typeof resources.$inferSelect;
    organizationId: string;
    clusterId: string;
    // Null for a public repository.
    provider: (typeof gitConnections.$inferSelect)["provider"] | null;
};

// Runs once per WatchGitSources job: every minute for all sources (public repositories included,
// which have no webhooks), and right after a push
// webhook for that connection only. For every resource with auto-deploy on, it checks the branch
// head and, when a push changed the watched directory, pulls the Compose file and deploys it.
// Throwing fails this run only; the next one runs regardless.
export async function watchGitSources(db: Database, signal: AbortSignal, connectionId?: string) {
    // First, so a closed pull request's deleted branch isn't checked below.
    await syncPreviews(db, signal, connectionId);

    const watched = await db
        .select({
            resource: resources,
            organizationId: clusters.organizationId,
            clusterId: projects.clusterId,
            provider: gitConnections.provider,
        })
        .from(resources)
        .leftJoin(gitConnections, eq(resources.gitConnectionId, gitConnections.id))
        .innerJoin(projects, eq(resources.projectId, projects.id))
        .innerJoin(clusters, eq(projects.clusterId, clusters.id))
        .where(
            and(
                connectionId ? eq(resources.gitConnectionId, connectionId) : undefined,
                sql`(${resources.gitSource}->>'autoDeploy')::boolean is true`,
                // A resource staged for deletion must not be redeployed behind the user's back.
                eq(resources.pendingDelete, false),
                sql`${projects.isInternal} is not true`,
            ),
        );

    // Resources on the same branch share one head check and one fetch, so a monorepo with many
    // Compose files costs the same as one.
    const groups = Map.groupBy(watched, ({ resource }) =>
        JSON.stringify([
            resource.gitConnectionId,
            resource.gitSource!.repositoryUrl,
            resource.gitSource!.branch,
        ]),
    );

    for (const group of groups.values()) {
        signal.throwIfAborted();

        try {
            await syncGroup(db, group, connectionId ? "webhook" : "poll");
        } catch (error) {
            // One unreachable repository must not stop the others; the next run retries it.
            signal.throwIfAborted();
            console.error("Watching Git failed:", error);
        }
    }
}

async function syncGroup(db: Database, group: Watched[], trigger: "webhook" | "poll") {
    const { resource, organizationId } = group[0]!;
    const source = resource.gitSource!;

    const repo = await getBoundGitRepository(
        db,
        organizationId,
        resource.gitConnectionId!,
        source.repositoryUrl,
        source.branch,
    );

    const head = await readGitHead(repo);
    const behind = group.filter((item) => item.resource.gitSource!.revision !== head);

    if (behind.length === 0) return;

    // An app source has no Compose file in Git, only a directory to watch.
    const files = await readGitSources(
        repo,
        behind.map(({ resource }) => ({
            path: resource.gitSource!.app ? null : resource.gitSource!.path,
            watchPath: resource.gitSource!.watchPath,
        })),
    );

    for (const [index, item] of behind.entries()) {
        const file = files[index]!;

        try {
            if (file instanceof Error) throw file;

            const deploymentId = await syncResource(db, item, file, trigger, async (content) =>
                readComposeConfigFiles(
                    repo,
                    { ...item.resource.gitSource!, revision: file.revision },
                    content,
                ),
            );

            // The deployment row is the durable outbox if enqueue is temporarily unavailable.
            if (deploymentId) await queueResourceDeployment(deploymentId).catch(() => {});
        } catch (error) {
            console.error(`Watching Git for resource ${item.resource.id} failed:`, error);
        }
    }
}

async function syncResource(
    db: Database,
    { resource, clusterId, provider }: Watched,
    file: GitFileSnapshot,
    trigger: "webhook" | "poll",
    readConfigFiles: (content: string) => Promise<Record<string, string>>,
): Promise<string | null> {
    const { gitConnectionId: connectionId, gitSource: source } = resource;

    if (!source) return null;

    const changed = file.blob !== source.blob || file.tree !== source.tree;
    let configFiles: Record<string, string> | null = {};

    if (changed) {
        try {
            configFiles = await readConfigFiles(
                source.app ? (resource.draftSpec ?? "") : file.content,
            );
        } catch (error) {
            if (!(error instanceof ORPCError && error.code === "BAD_REQUEST")) throw error;
            configFiles = null;
        }
    }

    return db.transaction(async (tx) => {
        const [locked] = await tx
            .select()
            .from(resources)
            .where(eq(resources.id, resource.id))
            .for("update");

        // Skip when the source changed meanwhile. Uncommitted edits (overrides) don't hold it back:
        // a push that changed the watched files replaces them below.
        if (
            !locked?.gitSource?.autoDeploy ||
            // Staged for deletion after the watch query above picked it up.
            locked.pendingDelete ||
            locked.gitConnectionId !== connectionId ||
            !sameSource(locked.gitSource, source)
        )
            return null;

        const gitSource = {
            ...locked.gitSource,
            revision: file.revision,
            message: file.message,
            blob: file.blob,
            tree: file.tree,
        };

        if (!changed) {
            await tx.update(resources).set({ gitSource }).where(eq(resources.id, resource.id));

            return null;
        }

        const [pulled] = await tx
            .update(resources)
            // An app source's Compose file and config edits are Clowder's; only its commit moves.
            .set(
                source.app
                    ? { gitSource }
                    : { draftSpec: file.content, draftConfigFiles: null, gitSource },
            )
            .where(eq(resources.id, resource.id))
            .returning();

        // Like an invalid Compose file below: a config file that cannot be read stays undeployed.
        if (!configFiles) return null;

        try {
            const shippedConfigFiles = source.app
                ? { ...configFiles, ...locked.draftConfigFiles }
                : configFiles;

            const metadata: DeploymentMetadata = {
                source: deploymentSource(provider ?? "generic"),
                trigger,
                commit: { sha: file.revision, message: file.message },
            };

            if (source.app) {
                const overrides = Object.entries(locked.draftConfigFiles ?? {})
                    .filter(([configFile, content]) => configFiles[configFile] !== content)
                    .map(([configFile]) => configFile);

                if (overrides.length > 0) metadata.configOverrides = overrides;
            }

            return await insertResourceDeployment(
                tx,
                db,
                pulled!,
                clusterId,
                false,
                metadata,
                shippedConfigFiles,
            );
        } catch (error) {
            // An invalid Compose file stays pulled but undeployed, like a manual pull would.
            // Anything else (such as an active deployment) rolls back, so the next run retries.
            if (error instanceof ORPCError && error.code === "BAD_REQUEST") return null;
            throw error;
        }
    });
}

function sameSource(left: ResourceGitSource, right: ResourceGitSource) {
    return (
        left.repositoryUrl === right.repositoryUrl &&
        left.branch === right.branch &&
        left.path === right.path &&
        left.watchPath === right.watchPath &&
        left.revision === right.revision
    );
}
