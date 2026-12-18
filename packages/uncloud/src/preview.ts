import YAML, { isMap, isNode, isScalar, isSeq } from "yaml";
import { mergedEntries, resolvedNode, serviceVariable } from "./compose";
import { unpinVolumeNames } from "./compose-move";

// The container port and protocol of an HTTP `x-ports` entry, after any hostname:
// `app.example.com:8080/https`, `${HOST:-a.com}:${PORT:-80}` or `8080`.
const HTTP_PORT = /(?:^|:)((?:\d+|\$\w+|\$\{\w+(?::?-\d+)?\})(?:\/https?)?)$/u;

/**
 * What a pull request's preview runs of a Compose file: everything that would collide with the
 * environment it was forked from is gone. HTTP ports move to hostnames of their own under the
 * cluster's domain, host ports and custom Caddy configs are left out, and volumes lose their
 * pinned names. External volumes stay shared.
 */
export function previewCompose(compose: string) {
    const unpinned = unpinVolumeNames(compose);
    const doc = YAML.parseDocument(unpinned);
    const services = doc.errors.length ? undefined : doc.get("services", true);

    // Whoever deploys it reports what's wrong with it.
    if (!isMap(services)) return compose;

    let changed = false;

    for (const { key, value: service } of services.items) {
        if (!isScalar(key) || !isMap(service)) continue;

        const ports = resolvedNode(doc, mergedEntries(doc, service).get("x-ports"));

        if (!isSeq(ports)) continue;

        const published = new Set(
            ports.items.flatMap((item) => {
                const node = isNode(item) ? resolvedNode(doc, item) : undefined;
                const text = isScalar(node) ? String(node.value).trim() : "";

                return HTTP_PORT.exec(text)?.[1] ?? [];
            }),
        );

        const name = `\${${serviceVariable(String(key.value))}_SERVICE_NAME}`;

        // Named in full rather than left to Uncloud, so `<SERVICE>_PUBLIC_DOMAIN` has a value and
        // ports after the first don't share its hostname.
        const entries = [...published].map(
            (port, index) => `${name}${index ? `-p${index + 1}` : ""}.\${CLOWDER_DOMAIN}:${port}`,
        );

        service.set("x-ports", doc.createNode(entries));
        changed = true;
    }

    // Every map, not only services, which may get these from an anchor or a `<<` merge.
    YAML.visit(doc, {
        Pair(_, pair) {
            const key = isScalar(pair.key) ? pair.key.value : undefined;

            if (key !== "x-caddy" && !(key === "ports" && isSeq(pair.value))) return;

            changed = true;

            return YAML.visit.REMOVE;
        },
    });

    return changed ? doc.toString() : unpinned;
}
