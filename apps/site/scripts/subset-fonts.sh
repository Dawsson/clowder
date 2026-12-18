#!/usr/bin/env bash
# Writes the Latin subsets in src/styles/fonts, with every OpenType feature kept. Run it after updating
# allo-font or @fontsource/maple-mono. Needs uv.
set -euo pipefail
cd "$(dirname "$0")/.."

# Same ranges as src/styles/fonts.css, which adds ⌘ (shortcuts) to Allo and █ (the terminal cursor) to Maple Mono.
unicodes="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212,U+FEFF,U+FFFD"

subset() {
    uvx --from "fonttools[woff]==4.60.1" pyftsubset "$1" --output-file="src/styles/fonts/$2" \
        --unicodes="$unicodes,$3" --layout-features="*" --name-IDs="*" --flavor=woff2
}

subset node_modules/allo-font/fonts/webfonts/AlloVariableFriendly.woff2 allo-latin.woff2 U+2318
subset node_modules/@fontsource/maple-mono/files/maple-mono-latin-400-normal.woff2 maple-mono-latin-400.woff2 U+2588
subset node_modules/@fontsource/maple-mono/files/maple-mono-latin-500-normal.woff2 maple-mono-latin-500.woff2 U+2588
