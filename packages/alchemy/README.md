# @clowder-run/alchemy

The [Alchemy](https://alchemy.run) provider for [Clowder](https://clowder.run): manage projects,
containers, Compose apps, S3 connections and buckets from TypeScript. It talks only to Clowder's
versioned API at `/api/v1`, so a deploy saves and ships your changes the same way the dashboard does.

## Install

```bash
npm install @clowder-run/alchemy alchemy effect @effect/platform-node
```

## Connect

Create an API key in your Clowder dashboard, then add a Clowder profile:

```bash
npx alchemy profile edit --add Clowder
```

In CI, set `CLOWDER_URL` and `CLOWDER_API_KEY` instead.

## Example

A project on one of your clusters, with nginx served over HTTPS:

```ts
import * as Alchemy from "alchemy";
import * as Clowder from "@clowder-run/alchemy";
import * as Effect from "effect/Effect";

export default Alchemy.Stack(
    "shop",
    { providers: Clowder.providers(), state: Alchemy.localState() },
    Effect.gen(function* () {
        const project = yield* Clowder.Project("shop", {
            name: "Shop",
            clusterId: "<cluster id>",
        });

        const web = yield* Clowder.Resource("web", {
            projectId: project.projectId,
            name: "web",
            image: "nginx",
            ports: [{ internal: 80, hostname: "shop.example.com" }],
        });

        return { resourceId: web.resourceId };
    }),
);
```

```bash
npx alchemy deploy
```

## Docs

Containers, Compose files, Git repositories, buckets and drift: https://clowder.run/docs/iac/alchemy

## License

Apache-2.0
