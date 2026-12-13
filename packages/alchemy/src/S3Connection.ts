import { isResolved } from "alchemy/Diff";
import * as Provider from "alchemy/Provider";
import { Resource } from "alchemy/Resource";
import * as Clowder from "@distilled.cloud/clowder";
import * as Effect from "effect/Effect";
import type { Providers } from "./Providers";
import * as Redacted from "effect/Redacted";
import { orUndefined } from "./Client";

type Secret = Redacted.Redacted<string>;

/** Where buckets are provisioned. Secrets are `Redacted`, so Alchemy encrypts them in its state. */
export type S3ConnectionSettings =
    | {
          provider: "generic";
          endpoint: string;
          region: string;
          forcePathStyle: boolean;
          accessKey: Secret;
          secretKey: Secret;
      }
    | { provider: "rustfs"; endpoint: string; accessKey: Secret; secretKey: Secret }
    | { provider: "r2"; accountId: string; apiToken: Secret };

export interface S3ConnectionProps {
    name: string;
    connection: S3ConnectionSettings;
}

export interface S3ConnectionAttributes {
    connectionId: string;
    name: string;
    provider: S3ConnectionSettings["provider"];
    endpoint: string;
    region: string;
    forcePathStyle: boolean;
    accountId: string | null;
    updatedAt: string;
}

/**
 * An S3 connection that Clowder provisions buckets from. Deleting it fails while buckets
 * provisioned from it remain.
 *
 * ```typescript
 * const storage = yield* Clowder.S3Connection("r2", {
 *     name: "R2",
 *     connection: { provider: "r2", accountId: "…", apiToken: Redacted.make(token) },
 * });
 * ```
 */
export type S3Connection = Resource<
    "Clowder.S3Connection",
    S3ConnectionProps,
    S3ConnectionAttributes,
    never,
    Providers
>;

export const S3Connection = Resource<S3Connection>("Clowder.S3Connection");

const attributes = ({
    id,
    ...connection
}: Clowder.GetS3ConnectionResponse): S3ConnectionAttributes => ({
    connectionId: id,
    ...connection,
});

// The SDK takes the secrets `Redacted` and reveals them only on the wire; the API doesn't count
// an access key as one.
const wire = (connection: S3ConnectionSettings): Clowder.CreateS3ConnectionRequestConnection =>
    connection.provider === "r2"
        ? connection
        : { ...connection, accessKey: Redacted.value(connection.accessKey) };

const get = (connectionId: string) => Clowder.getS3Connection({ connectionId }).pipe(orUndefined);

export const S3ConnectionProvider = () =>
    Provider.succeed(
        S3Connection,
        S3Connection.Provider.of({
            stables: ["connectionId"],
            // The API refuses to change a connection's provider.
            diff: ({ news, output }) =>
                Effect.sync(() =>
                    isResolved(news) && output && news.connection.provider !== output.provider
                        ? ({ action: "replace" } as const)
                        : undefined,
                ),
            reconcile: Effect.fn(function* ({ news, output }) {
                const observed = output && (yield* get(output.connectionId));
                const body = { name: news.name, connection: wire(news.connection) };

                if (!observed) return attributes(yield* Clowder.createS3Connection(body));

                // Secrets are write-only, so there is nothing to compare them with: send it all.
                return attributes(
                    yield* Clowder.replaceS3Connection({ connectionId: observed.id, ...body }),
                );
            }),
            delete: Effect.fn(function* ({ output }) {
                yield* Clowder.deleteS3Connection({ connectionId: output.connectionId }).pipe(
                    orUndefined,
                );
            }),
            read: Effect.fn(function* ({ output }) {
                if (!output?.connectionId) return undefined;
                const connection = yield* get(output.connectionId);

                return connection && attributes(connection);
            }),
            list: Effect.fn(function* () {
                const connections = yield* Clowder.listS3Connections({});

                return connections.map(attributes);
            }),
        }),
    );
