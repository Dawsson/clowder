import YAML, { isMap, isScalar } from "yaml";

// The Deploy settings' edit of a service's Compose `build`: what builds its image.

/** `auto` builds the context's Dockerfile when the commit has one, else Railpack does. */
export type BuildWith = "auto" | "dockerfile" | "railpack";

function openBuild(composeText: string, service: string) {
    const doc = YAML.parseDocument(composeText);

    if (doc.errors.length > 0) throw new Error("Invalid compose YAML");

    if (!isMap(doc.getIn(["services", service], true)))
        throw new Error(`Compose has no service "${service}"`);

    const path = ["services", service, "build"];

    return { doc, path, build: doc.getIn(path, true) };
}

/**
 * What builds the service's image, or null when it sets no `build` of its own. Throws on invalid
 * YAML or a missing service.
 */
export function serviceBuildWith(composeText: string, service: string): BuildWith | null {
    const { build } = openBuild(composeText, service);

    // `build: .` is a context alone.
    if (isScalar(build)) return "auto";

    if (!isMap(build)) return null;

    if (build.get("x-railpack") === true) return "railpack";

    return build.has("dockerfile") ? "dockerfile" : "auto";
}

/**
 * Sets what builds the service's image. `dockerfile` keeps a path already set, else uses
 * `Dockerfile`; `auto` drops it.
 */
export function setServiceBuildWith(composeText: string, service: string, buildWith: BuildWith) {
    const { doc, path, build } = openBuild(composeText, service);

    const map = isScalar(build) ? doc.createNode({ context: build.value }) : build;

    if (!isMap(map)) throw new Error(`Service "${service}" has no build section`);

    map.delete("x-railpack");

    if (buildWith === "railpack") {
        map.delete("dockerfile");
        map.set("x-railpack", true);
    } else if (buildWith === "auto") map.delete("dockerfile");
    else if (!map.has("dockerfile")) map.set("dockerfile", "Dockerfile");

    doc.setIn(path, map);

    return doc.toString();
}
