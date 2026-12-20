import * as Test from "@alchemy.run/test/Vitest";
import * as Clowder from "@clowder-run/alchemy";
import { deployments, kubernetesClusters, projects } from "@clowder/db/schema/index";
import * as runtime from "@clowder/workflows/runtime";
import { call } from "@orpc/server";
import type { StartedK3sContainer } from "@testcontainers/k3s";
import { eq } from "drizzle-orm";
import * as Effect from "effect/Effect";
import { afterAll, beforeAll, expect, vi } from "vite-plus/test";
import type { Context } from "../../packages/api/src/context";
import { clusterRouter } from "../../packages/api/src/routers/cluster";
import { environmentNamespace } from "../../packages/kubernetes/src/manifests";
import { deployResource } from "../../packages/workflows/src/deploy-resource";
import { serveClowderApi } from "../clowder-api";
import { startK3s } from "../k3s";

/*
 * The Alchemy provider against a real k3s cluster: projects and manifests resources made
 * through /api/v1, deployed by the real DeployResource job as soon as the API queues it.
 */

let k3s: StartedK3sContainer;

let api: Awaited<ReturnType<typeof serveClowderApi>>;

let clusterId: string;

let kubectl: (...args: string[]) => Promise<string>;

beforeAll(async () => {
    vi.stubEnv("APP_SECRET", "a-secure-test-encryption-key-32-characters");

    const started = await startK3s();

    ({ k3s, kubectl } = started);

    api = await serveClowderApi("alchemy_k3s");

    // Like the worker: run the job, and end a failed attempt the way its failure hook does.
    vi.spyOn(runtime, "queueResourceDeployment").mockImplementation(async (deploymentId) => {
        void deployResource(
            api.db,
            deploymentId,
            AbortSignal.timeout(150_000),
            async () => {},
        ).catch(() =>
            api.db
                .update(deployments)
                .set({ status: "failed", finishedAt: new Date() })
                .where(eq(deployments.id, deploymentId)),
        );
    });

    // SAFETY: adding a cluster reads only the session's user and active organization.
    const context = {
        db: api.db,
        session: { user: { id: "owner" }, session: { activeOrganizationId: api.organizationId } },
    } as Context;

    ({ id: clusterId } = await call(
        clusterRouter.createKubernetesCluster,
        { name: "k3s", ...started.credentials },
        { context },
    ));
}, 240_000);

afterAll(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await api?.stop();
    await k3s?.stop();
});

const { test } = Test.make({ providers: Clowder.providers() });

const deployment = (env: string, image = "busybox:1.37") => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      terminationGracePeriodSeconds: 0
      containers:
        - name: main
          image: ${image}
          command: ["sh", "-c", "sleep 3600"]
          env:
            - name: GREETING
              value: ${env}
`;

const app = (spec: string, variables?: Record<string, string>) =>
    Effect.gen(function* () {
        const project = yield* Clowder.Project("app", { name: "App", clusterId });

        const web = yield* Clowder.Resource("web", {
            projectId: project.projectId,
            name: "web",
            spec,
            variables,
        });

        return { project, web };
    });

const greeting = (projectId: string) =>
    Effect.promise(() =>
        kubectl(
            "-n",
            environmentNamespace(projectId),
            "get",
            "deployment",
            "web",
            "-o",
            "jsonpath={.spec.template.spec.containers[0].env[0].value}",
        ),
    );

test.provider(
    "deploys manifests to the cluster, rolls out a change, and removes them on destroy",
    (stack) =>
        Effect.gen(function* () {
            const created = yield* stack.deploy(app(deployment("hello")));
            const namespace = environmentNamespace(created.project.projectId);

            expect(created.web).toMatchObject({
                type: "manifests",
                deploymentId: expect.any(String),
            });
            expect(yield* greeting(created.project.projectId)).toBe("hello");
            // The apply returned only once the rollout was available.
            expect(
                yield* Effect.promise(() =>
                    kubectl(
                        "-n",
                        namespace,
                        "get",
                        "deployment",
                        "web",
                        "-o",
                        "jsonpath={.status.availableReplicas}",
                    ),
                ),
            ).toBe("1");

            const updated = yield* stack.deploy(app(deployment("bye")));

            expect(updated.web.resourceId).toBe(created.web.resourceId);
            expect(updated.web.deploymentId).not.toBe(created.web.deploymentId);
            expect(yield* greeting(created.project.projectId)).toBe("bye");

            yield* stack.destroy();

            expect(
                yield* Effect.promise(() =>
                    kubectl("-n", namespace, "get", "deployments", "-o", "name"),
                ),
            ).toBe("");
            expect(
                yield* Effect.promise(() =>
                    api.db
                        .select()
                        .from(projects)
                        .where(eq(projects.id, created.project.projectId)),
                ),
            ).toEqual([]);
        }),
    { timeout: 240_000 },
);

test.provider(
    "manifests resources take no Variables, so the apply fails before anything is created",
    (stack) =>
        Effect.gen(function* () {
            const error = yield* stack
                .deploy(app(deployment("hello"), { GREETING: "x" }))
                .pipe(Effect.flip);

            expect(String(error)).toContain("Manifests resources have no Variables.");

            yield* stack.destroy();
        }),
    { timeout: 60_000 },
);

test.provider(
    "a rollout that never becomes ready fails the apply and is removed, and the fixed manifest deploys",
    (stack) =>
        Effect.gen(function* () {
            const error = yield* stack
                .deploy(app(deployment("hello", "clowder.invalid/missing:never")))
                .pipe(Effect.flip);

            expect(String(error)).toContain("failed");

            // The failed first create was removed from the cluster and from Clowder.
            const project = yield* Effect.promise(() =>
                api.db.select().from(projects).where(eq(projects.clusterId, clusterId)),
            );

            expect(project).toHaveLength(1);
            expect(
                yield* Effect.promise(() =>
                    kubectl(
                        "-n",
                        environmentNamespace(project[0]!.id),
                        "get",
                        "deployments",
                        "-o",
                        "name",
                    ),
                ),
            ).toBe("");

            const fixed = yield* stack.deploy(app(deployment("hello")));

            expect(yield* greeting(fixed.project.projectId)).toBe("hello");

            yield* stack.destroy();
        }),
    { timeout: 300_000 },
);

const inNamespaces = (production: string | undefined, staging?: string) =>
    Effect.gen(function* () {
        const project = yield* Clowder.Project("app", {
            name: "App",
            clusterId,
            namespace: production,
        });

        const { projectId } = project;

        const environment = yield* Clowder.Environment("staging", {
            projectId,
            name: "staging",
            namespace: staging,
        });

        const web = yield* Clowder.Resource("web", {
            projectId,
            environmentId: environment.environmentId,
            name: "web",
            spec: deployment("hello"),
        });

        return { project, environment, web };
    });

const deploymentsIn = (namespace: string) =>
    Effect.promise(() => kubectl("-n", namespace, "get", "deployments", "-o", "name"));

test.provider(
    "projects and environments go to the namespaces they name, and moving one replaces it",
    (stack) =>
        Effect.gen(function* () {
            const names = ["al-prod", "al-staging", "al-next"];

            const limit = (namespaces: string[] | null) =>
                Effect.promise(() =>
                    api.db
                        .update(kubernetesClusters)
                        .set({ namespaces })
                        .where(eq(kubernetesClusters.clusterId, clusterId)),
                );

            for (const name of names)
                yield* Effect.promise(() => kubectl("create", "namespace", name));

            yield* limit(names);

            const refused = yield* stack.deploy(inNamespaces(undefined)).pipe(Effect.flip);

            expect(String(refused)).toContain("Pick one of this cluster's namespaces");

            const created = yield* stack.deploy(inNamespaces("al-prod", "al-staging"));

            expect(created.project.namespace).toBe("al-prod");
            expect(created.environment.namespace).toBe("al-staging");
            expect(yield* deploymentsIn("al-staging")).toBe("deployment.apps/web");

            // Nothing changed, so nothing is replaced.
            const again = yield* stack.deploy(inNamespaces("al-prod", "al-staging"));

            expect(again.environment.environmentId).toBe(created.environment.environmentId);

            const moved = yield* stack.deploy(inNamespaces("al-prod", "al-next"));

            expect(moved.project.projectId).toBe(created.project.projectId);
            expect(moved.environment.environmentId).not.toBe(created.environment.environmentId);
            expect(yield* deploymentsIn("al-next")).toBe("deployment.apps/web");
            expect(yield* deploymentsIn("al-staging")).toBe("");

            yield* stack.destroy();
            yield* limit(null);
        }),
    { timeout: 240_000 },
);
