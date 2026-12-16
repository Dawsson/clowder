import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { ImageResponse } from "takumi-js/response";
import { ClowderLogo } from "@/components/clowder-logo";
import { appName } from "@/lib/shared";

// The same Allo cut the docs use (allo-font/friendly).
const allo = readFile(
    fileURLToPath(import.meta.resolve("allo-font/fonts/webfonts/AlloVariableFriendly.woff2")),
);

export interface OGImageProps {
    title: string;
    description?: string;
}

/** A 1200×630 social preview for a docs page: the logo, its title and its description. */
export async function ogImage({ title, description }: OGImageProps) {
    return new ImageResponse(
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                height: "100%",
                padding: 80,
                color: "white",
                fontFamily: "Allo",
                // The docs' darkest neutral (global.css).
                backgroundColor: "oklch(0.145 0.008 128)",
            }}
        >
            <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 36 }}>
                {/* The docs' default lime accent (global.css). */}
                <ClowderLogo width={52} height={52} fill="oklch(0.86 0.2 128)" />
                {appName}
            </div>
            <span style={{ marginTop: "auto", fontSize: 84, fontWeight: 650 }}>{title}</span>
            {description && (
                <span
                    style={{
                        marginTop: 20,
                        fontSize: 38,
                        lineHeight: 1.35,
                        color: "rgba(255,255,255,0.6)",
                        lineClamp: 2,
                    }}
                >
                    {description}
                </span>
            )}
        </div>,
        { width: 1200, height: 630, format: "webp", fonts: [{ name: "Allo", data: await allo }] },
    );
}
