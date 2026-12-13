---
name: clowder
description: Deploy and manage apps on Clowder, a PaaS on top of Uncloud, through its MCP server, its /api/v1 REST API or the @clowder-run/alchemy provider. Use when a task mentions Clowder, CLOWDER_URL or CLOWDER_API_KEY, deploying a Compose file to a Clowder cluster, or a repository with an alchemy.run.ts that imports @clowder-run/alchemy.
---

# Clowder

Clowder deploys Compose files (or Kubernetes manifests) to clusters. Everything belongs to an organization: **clusters**, **projects** on a cluster, and **resources** in a project. A resource is a Compose file plus its Variables, and it runs only once it's deployed.

The docs are written for agents too. Read them before guessing:

- `https://clowder.run/llms.txt` lists every page; add `.md` to any page URL for markdown.
- [AI agents](https://clowder.run/docs/agents.md) has the rules and a first deployment.
- [MCP server](https://clowder.run/docs/mcp.md) explains connecting.

## Pick the interface

1. **The repository has an `alchemy.run.ts` using `@clowder-run/alchemy`**: edit that code and run `alchemy deploy`. Never change those resources through MCP, the API or the dashboard: Alchemy owns them, and `alchemy drift` reverts outside edits. Docs: `/docs/iac/alchemy.md`.
2. **The `clowder` MCP server is connected**: use its tools. They are the `/api/v1` routes (`projects_list`, `resources_create`, `resources_deploy`, `deployments_get`, ...).
3. **Otherwise**: call `$CLOWDER_URL/api/v1` with the header `x-api-key: $CLOWDER_API_KEY`. The OpenAPI document is at `$CLOWDER_URL/api/v1/openapi.json`.

If none of these is set up, ask the user for the install's URL and an API key (Settings → API keys). The key has full access to its organization.

## Rules

- **Saving doesn't deploy.** After creating or updating a resource, create a deployment, then poll it every few seconds until `status` is `ready`, `failed` or `cancelled`. On `failed`, read `error`. A deployment stuck in `queued` for minutes means no worker is running; tell the user.
- **Compose is Uncloud's dialect.** Publish with `x-ports` (`80/https`, `app.example.com:80/https`, `5432:5432@host`), not `ports`. `env_file` only reads `.env`, which means the resource's Variables. Service names are lowercase letters, digits and dashes.
- **Configuration goes in Variables**, used as `${NAME}` in Compose. An unset `${NAME}` becomes empty; write `${NAME:?}` for required values.
- **Every service gets built-ins** like `CLOWDER_DOMAIN`, `<SERVICE>_INTERNAL_HOST` and `<SERVICE>_SERVICE_NAME`. Use them instead of guessing hostnames: deployed names are prefixed, like `shop-k3f9x2-web`.
- **Reference other resources by id**: a Variable `DATABASE_URL={{ <resource id>.DATABASE_URL }}` reads another resource's value on the same cluster when this one deploys.
- **Git resources live in Git.** Commit to the repository instead of updating their `spec`.
- **Ask before deleting.** Deleting a project deletes its volumes and their data.
- **No logs over the API.** Ask the user to check the resource's Logs tab.

Errors usually say what to fix; otherwise see `/docs/troubleshooting.md`.
