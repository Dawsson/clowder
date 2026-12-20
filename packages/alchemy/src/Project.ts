import { isResolved } from "alchemy/Diff";
import * as Provider from "alchemy/Provider";
import { Resource } from "alchemy/Resource";
import * as Clowder from "@distilled.cloud/clowder";
import * as Effect from "effect/Effect";
import type { Providers } from "./Providers";
import { namespaceOf, orUndefined, requireNamespace } from "./Client";

export interface ProjectProps {
    name: string;
    description?: string;
    /** The cluster the project deploys to, from the dashboard. Changing it replaces the project. */
    clusterId: string;
    /**
     * The namespace of its `production` environment, on a Kubernetes cluster. Generated when left
     * out, and required on a cluster limited to some namespaces. Changing it replaces the project.
     */
    namespace?: string;
}

export interface ProjectAttributes {
    projectId: string;
    name: string;
    description: string | null;
    clusterId: string;
    /** The one it was created with; null for a generated one. */
    namespace: string | null;
}

/**
 * A Clowder project: a group of resources deployed to one cluster.
 *
 * ```typescript
 * const project = yield* Clowder.Project("app", { name: "App", clusterId: "…" });
 * ```
 */
// Requires the Clowder collection, so `Clowder.providers()` satisfies a Stack that uses it.
export type Project = Resource<
    "Clowder.Project",
    ProjectProps,
    ProjectAttributes,
    never,
    Providers
>;

export const Project = Resource<Project>("Clowder.Project");

// The SDK's types don't have `namespace` yet, though it passes the field through both ways.
type ApiProject = Clowder.GetProjectResponse & { namespace?: string | null };

const attributes = (project: ApiProject): ProjectAttributes => ({
    projectId: project.id,
    name: project.name,
    description: project.description,
    clusterId: project.clusterId,
    namespace: namespaceOf(project),
});

const get = (projectId: string) => Clowder.getProject({ projectId }).pipe(orUndefined);

export const ProjectProvider = () =>
    Provider.succeed(
        Project,
        Project.Provider.of({
            stables: ["projectId"],
            diff: ({ news, output }) =>
                Effect.sync(() => {
                    if (!isResolved(news)) return undefined;

                    if (
                        output &&
                        (news.clusterId !== output.clusterId ||
                            namespaceOf(news) !== namespaceOf(output))
                    )
                        return { action: "replace" } as const;

                    return undefined;
                }),
            reconcile: Effect.fn(function* ({ news, output }) {
                const observed = output && (yield* get(output.projectId));

                if (!observed) {
                    const request = {
                        name: news.name,
                        description: news.description,
                        clusterId: news.clusterId,
                        namespace: news.namespace,
                    };

                    const created = attributes(yield* Clowder.createProject(request));

                    yield* requireNamespace(
                        news,
                        created,
                        Clowder.deleteProject({ projectId: created.projectId }),
                    );

                    return created;
                }

                if (
                    observed.name === news.name &&
                    observed.description === (news.description ?? null)
                )
                    return attributes(observed);

                return attributes(
                    yield* Clowder.updateProject({
                        projectId: observed.id,
                        name: news.name,
                        description: news.description ?? null,
                    }),
                );
            }),
            // Removes every resource of the project from its cluster, then the volumes they left behind
            // (with their data), then the project.
            delete: Effect.fn(function* ({ output }) {
                yield* Clowder.deleteProject({ projectId: output.projectId }).pipe(orUndefined);
            }),
            read: Effect.fn(function* ({ output }) {
                if (!output?.projectId) return undefined;
                const project = yield* get(output.projectId);

                return project && attributes(project);
            }),
            list: Effect.fn(function* () {
                const projects = yield* Clowder.listProjects({});

                return projects.map(attributes);
            }),
        }),
    );
