import { expect, it } from "vite-plus/test";
import { s3DraftComplete } from "../../apps/web/src/lib/s3";

const empty = {
    endpoint: "",
    region: "us-east-1",
    forcePathStyle: false,
    accountId: "",
    accessKey: "",
    secretKey: "",
    apiToken: "",
};

const filled = {
    ...empty,
    accessKey: "hip_access",
    secretKey: "hip_secret",
    apiToken: "hipc_pat_token",
};

it("accepts only all-empty or all-filled Hippius credential edits", () => {
    expect(s3DraftComplete("hippius", filled, true)).toBe(true);
    expect(s3DraftComplete("hippius", { ...filled, apiToken: "" }, true)).toBe(false);
    expect(s3DraftComplete("hippius", filled, false)).toBe(true);
    expect(s3DraftComplete("hippius", empty, false)).toBe(true);
    expect(s3DraftComplete("hippius", { ...empty, apiToken: "only" }, false)).toBe(false);
});
