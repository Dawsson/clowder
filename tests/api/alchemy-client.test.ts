import { createServer, type IncomingMessage, type Server } from "node:http";
import { orUndefined, revealed, waitUntil } from "@clowder-run/alchemy/Client";
import * as Clowder from "@distilled.cloud/clowder";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { close, listen, port } from "../clowder-api";

type Seen = { method?: string; url?: string; key?: string };

describe("the Alchemy provider's use of @distilled.cloud/clowder", () => {
    let server: Server;
    let base: string;
    let seen: Seen[] = [];
    // What the next request gets back.
    let reply = { status: 200, body: "{}" };

    const drain = (req: IncomingMessage) => new Promise((done) => req.resume().on("end", done));

    beforeAll(async () => {
        server = await listen(
            createServer(async (req, res) => {
                seen.push({
                    method: req.method,
                    url: req.url,
                    key: req.headers["x-api-key"]?.toString(),
                });
                await drain(req);
                res.writeHead(reply.status, { "content-type": "application/json" });
                res.end(reply.body);
            }),
        );
        base = `http://127.0.0.1:${port(server)}`;
    });

    afterAll(() => close(server));

    const run = <A, E>(
        effect: Effect.Effect<A, E, Clowder.ClowderOpContext>,
        url = base,
        key = "k",
    ) =>
        Effect.runPromiseExit(
            effect.pipe(
                Effect.provide(
                    Layer.mergeAll(
                        FetchHttpClient.layer,
                        Clowder.credentials({ url, apiKey: Redacted.make(key) }),
                    ),
                ),
            ),
        );

    const failure = <A, E>(exit: Exit.Exit<A, E>) =>
        Exit.isFailure(exit) ? Cause.squash(exit.cause) : undefined;

    const project = '{"id":"p","name":"App","description":null,"clusterId":"c"}';

    it("sends the key to the instance's /api/v1, keeping a base path", async () => {
        seen = [];
        reply = { status: 200, body: project };

        await run(Clowder.getProject({ projectId: "p" }), `${base}/clowder/`, "secret");

        expect(seen).toEqual([{ method: "GET", url: "/clowder/api/v1/projects/p", key: "secret" }]);
    });

    it("reads only a 404 as gone", async () => {
        reply = { status: 404, body: '{"code":"NOT_FOUND","message":"Project not found."}' };

        expect(await run(orUndefined(Clowder.getProject({ projectId: "p" })))).toEqual(
            Exit.succeed(undefined),
        );

        // A refused key or a missing permission must never read as "gone": state would drop the row.
        for (const [status, tag] of [
            [401, "Unauthorized"],
            [403, "Forbidden"],
        ] as const) {
            reply = { status, body: '{"message":"nope"}' };

            const exit = await run(orUndefined(Clowder.getProject({ projectId: "p" })));

            expect(failure(exit)).toMatchObject({ _tag: tag });
        }
    });

    it("reveals the secret maps the SDK returns Redacted", () => {
        expect(revealed({ KEY: Redacted.make("s3cret"), HOST: "db", GONE: undefined })).toEqual({
            KEY: "s3cret",
            HOST: "db",
        });
    });

    it("polls until done, and gives up at its timeout", async () => {
        let polls = 0;
        const poll = Effect.sync(() => ++polls);

        expect(await Effect.runPromise(waitUntil(poll, (count) => count === 2, "1 minute"))).toBe(
            2,
        );

        const exit = await Effect.runPromiseExit(waitUntil(poll, () => false, "100 millis"));

        expect(Cause.isTimeoutError(failure(exit))).toBe(true);
    });
});
