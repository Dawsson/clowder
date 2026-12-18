import { render } from "svelte/server";
import { expect, it } from "vite-plus/test";
import DitherAvatar from "$lib/components/shared/dither-avatar.svelte";

const avatar = (name: string) => render(DitherAvatar, { props: { name } }).body;

it("draws the same picture for the same name and another for another", () => {
    expect(avatar("Acme")).toBe(avatar("Acme"));
    expect(avatar("Acme")).not.toBe(avatar("Northwind"));
    expect(avatar("Acme")).toContain("<path");
});
