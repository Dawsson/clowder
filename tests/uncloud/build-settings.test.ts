import { describe, expect, it } from "vite-plus/test";
import { composeBuilds } from "../../packages/uncloud/src/build-spec";
import {
    railpackPortWarning,
    serviceBuildSettings,
    setServiceBuildSettings,
    type BuildSettings,
} from "../../packages/uncloud/src/build-settings";

const compose = `services:
  short:
    build: .
  web:
    build:
      context: app # the app
      dockerfile: docker/web.Dockerfile
      args: { A: "1" }
  db:
    image: postgres
`;

const web = serviceBuildSettings(compose, "web")!;

const railpack: BuildSettings = {
    ...web,
    buildWith: "railpack",
    context: "../..",
    install: "pnpm install --ignore-scripts",
    build: " pnpm --filter docs build ",
    start: "",
};

describe("serviceBuildSettings", () => {
    it("reads how each service builds, and nothing for one that doesn't build", () => {
        expect(serviceBuildSettings(compose, "short")).toEqual({
            buildWith: "auto",
            context: ".",
            dockerfile: "",
            install: "",
            build: "",
            start: "",
        });
        expect(web).toMatchObject({
            buildWith: "dockerfile",
            context: "app",
            dockerfile: "docker/web.Dockerfile",
        });
        expect(serviceBuildSettings(compose, "db")).toBeNull();
        expect(() => serviceBuildSettings(compose, "missing")).toThrow("no service");
    });
});

describe("setServiceBuildSettings", () => {
    it("writes Railpack's commands, which the build reads as its variables", () => {
        const updated = setServiceBuildSettings(compose, "web", railpack);

        expect(updated).toContain("# the app");
        expect(serviceBuildSettings(updated, "web")).toEqual({
            ...railpack,
            dockerfile: "",
            build: "pnpm --filter docs build",
        });
        expect(composeBuilds(updated)[1]).toMatchObject({
            context: "../..",
            dockerfile: undefined,
            railpack: true,
            railpackEnv: {
                RAILPACK_INSTALL_CMD: "pnpm install --ignore-scripts",
                RAILPACK_BUILD_CMD: "pnpm --filter docs build",
            },
            args: { A: "1" },
        });
    });

    it("keeps a shell $ in a command from Compose interpolation, and leaves unedited ones as written", () => {
        const updated = setServiceBuildSettings(compose, "web", {
            ...railpack,
            start: "gunicorn -b 0.0.0.0:$PORT app",
        });

        expect(updated).toContain("0.0.0.0:$$PORT");
        expect(serviceBuildSettings(updated, "web")?.start).toBe("gunicorn -b 0.0.0.0:$PORT app");
        expect(composeBuilds(updated)[1]?.railpackEnv?.RAILPACK_START_CMD).toBe(
            "gunicorn -b 0.0.0.0:$PORT app",
        );

        const handWritten = updated.replace("$$PORT", "${PORT}");
        const saved = serviceBuildSettings(handWritten, "web")!;

        expect(setServiceBuildSettings(handWritten, "web", { ...saved, context: "app" })).toContain(
            "0.0.0.0:${PORT}",
        );
    });

    it("forces Railpack without commands, and drops them for another builder", () => {
        const plain = setServiceBuildSettings(compose, "web", {
            ...railpack,
            install: "",
            build: "",
        });

        expect(composeBuilds(plain)[1]).toMatchObject({ railpack: true, railpackEnv: {} });

        const dockerfile = setServiceBuildSettings(
            setServiceBuildSettings(compose, "web", railpack),
            "web",
            { ...railpack, buildWith: "dockerfile", dockerfile: "" },
        );

        expect(composeBuilds(dockerfile)[1]).toMatchObject({
            dockerfile: "Dockerfile",
            railpack: false,
            railpackEnv: {},
        });
        expect(
            serviceBuildSettings(
                setServiceBuildSettings(compose, "web", { ...web, buildWith: "auto" }),
                "web",
            )?.buildWith,
        ).toBe("auto");
    });

    it("expands `build: .` to take a setting", () => {
        const updated = setServiceBuildSettings(compose, "short", {
            ...serviceBuildSettings(compose, "short")!,
            buildWith: "railpack",
        });

        expect(composeBuilds(updated)[0]).toMatchObject({
            service: "short",
            context: ".",
            railpack: true,
        });
    });

    it("refuses a service without a build section", () => {
        expect(() => setServiceBuildSettings(compose, "db", railpack)).toThrow("no build section");
    });
});

describe("railpackPortWarning", () => {
    const app = (environment: string) => `services:
  app:
    build: { context: ., x-railpack: true }
${environment}
  plain:
    build: .
`;

    it("warns when a Railpack app's PORT isn't the domain's port", () => {
        expect(
            railpackPortWarning(app("    environment: { PORT: 8080 }"), "app", 8080, "3000"),
        ).toBeNull();
        expect(
            railpackPortWarning(app("    environment: [PORT=8080]"), "app", 80, undefined),
        ).toContain("port 8080");
        expect(railpackPortWarning(app(""), "app", 3000, "3000")).toBeNull();
        expect(railpackPortWarning(app(""), "app", 80, undefined)).toContain("isn't set");
    });

    it("leaves services Railpack doesn't build alone", () => {
        expect(railpackPortWarning(app(""), "plain", 80, undefined)).toBeNull();
        expect(railpackPortWarning("not: [yaml", "app", 80, undefined)).toBeNull();
    });
});

describe("setServiceBuildSettings with a block command", () => {
    it("keeps an unedited block command as written", () => {
        const block = `services:
  web:
    build:
      context: .
      x-railpack:
        build: |
          npm run \${BUILD_SCRIPT}
`;

        const saved = serviceBuildSettings(block, "web")!;

        expect(setServiceBuildSettings(block, "web", { ...saved, context: "app" })).toContain(
            "npm run ${BUILD_SCRIPT}",
        );
    });
});
