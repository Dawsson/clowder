import { describe, expect, it } from "vite-plus/test";
import { composeBuilds } from "../../packages/uncloud/src/build-spec";
import { serviceBuildWith, setServiceBuildWith } from "../../packages/uncloud/src/build-with";

const compose = `services:
  short:
    build: .
  web:
    build:
      context: app # the app
      dockerfile: docker/web.Dockerfile
  db:
    image: postgres
`;

describe("serviceBuildWith", () => {
    it("reads what builds each service, and nothing for one that doesn't build", () => {
        expect(serviceBuildWith(compose, "short")).toBe("auto");
        expect(serviceBuildWith(compose, "web")).toBe("dockerfile");
        expect(serviceBuildWith(compose, "db")).toBeNull();
        expect(() => serviceBuildWith(compose, "missing")).toThrow("no service");
    });
});

describe("setServiceBuildWith", () => {
    it("switches between Railpack, a Dockerfile and either, keeping comments and a set path", () => {
        const railpack = setServiceBuildWith(compose, "web", "railpack");

        expect(railpack).toContain("context: app # the app");
        expect(serviceBuildWith(railpack, "web")).toBe("railpack");
        expect(composeBuilds(railpack)).toMatchObject([
            { service: "short", railpack: false },
            { service: "web", dockerfile: undefined, railpack: true },
        ]);

        const dockerfile = setServiceBuildWith(railpack, "web", "dockerfile");

        expect(composeBuilds(dockerfile)[1]).toMatchObject({
            dockerfile: "Dockerfile",
            railpack: false,
        });
        expect(
            composeBuilds(setServiceBuildWith(compose, "web", "dockerfile"))[1]?.dockerfile,
        ).toBe("docker/web.Dockerfile");
        expect(serviceBuildWith(setServiceBuildWith(compose, "web", "auto"), "web")).toBe("auto");
    });

    it("expands `build: .` to take a setting", () => {
        const railpack = setServiceBuildWith(compose, "short", "railpack");

        expect(composeBuilds(railpack)[0]).toMatchObject({
            service: "short",
            context: ".",
            railpack: true,
        });
    });

    it("refuses a service without a build section", () => {
        expect(() => setServiceBuildWith(compose, "db", "railpack")).toThrow("no build section");
    });
});
