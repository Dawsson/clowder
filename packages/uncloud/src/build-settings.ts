import YAML, { isMap, isScalar } from "yaml";

// The Deploy settings' edit of a service's Compose `build`: what builds its image, and from where.

/** `auto` builds the context's Dockerfile when the commit has one, else Railpack does. */
export type BuildWith = "auto" | "dockerfile" | "railpack";

export type BuildSettings = {
    buildWith: BuildWith;
    /** The directory to build, relative to the Compose file. */
    context: string;
    /** Relative to the context; only with `dockerfile`, where empty means `Dockerfile`. */
    dockerfile: string;
    /** Railpack's commands, only with `railpack`; empty ones it detects. */
    install: string;
    build: string;
    start: string;
};

const COMMANDS = ["install", "build", "start"] as const;

function openBuild(composeText: string, service: string) {
    const doc = YAML.parseDocument(composeText);

    if (doc.errors.length > 0) throw new Error("Invalid compose YAML");

    if (!isMap(doc.getIn(["services", service], true)))
        throw new Error(`Compose has no service "${service}"`);

    const path = ["services", service, "build"];

    return { doc, path, build: doc.getIn(path, true) };
}

/**
 * How the service builds, or null when it sets no `build` of its own. Throws on invalid YAML or a
 * missing service.
 */
export function serviceBuildSettings(composeText: string, service: string): BuildSettings | null {
    const { build } = openBuild(composeText, service);

    // `build: .` is a context alone.
    if (isScalar(build))
        return {
            buildWith: "auto",
            context: String(build.value ?? ""),
            dockerfile: "",
            install: "",
            build: "",
            start: "",
        };

    if (!isMap(build)) return null;

    const railpack = build.get("x-railpack", true);
    const commands = isMap(railpack) ? railpack : undefined;

    return {
        buildWith:
            commands || build.get("x-railpack") === true
                ? "railpack"
                : build.has("dockerfile")
                  ? "dockerfile"
                  : "auto",
        context: String(build.get("context") ?? "") || ".",
        dockerfile: String(build.get("dockerfile") ?? ""),
        install: String(commands?.get("install") ?? ""),
        build: String(commands?.get("build") ?? ""),
        start: String(commands?.get("start") ?? ""),
    };
}

/** Writes the service's build settings, leaving the rest of its `build` as written. */
export function setServiceBuildSettings(
    composeText: string,
    service: string,
    settings: BuildSettings,
) {
    const { doc, path, build } = openBuild(composeText, service);

    const map = isScalar(build) ? doc.createNode({ context: build.value }) : build;

    if (!isMap(map)) throw new Error(`Service "${service}" has no build section`);

    map.set("context", settings.context.trim() || ".");

    if (settings.buildWith === "dockerfile")
        map.set("dockerfile", settings.dockerfile.trim() || "Dockerfile");
    else map.delete("dockerfile");

    const commands = COMMANDS.flatMap((key) => {
        const command = settings[key].trim();

        return command ? [[key, command] as const] : [];
    });

    if (settings.buildWith === "railpack")
        map.set(
            "x-railpack",
            commands.length ? doc.createNode(Object.fromEntries(commands)) : true,
        );
    else map.delete("x-railpack");

    doc.setIn(path, map);

    return doc.toString();
}
