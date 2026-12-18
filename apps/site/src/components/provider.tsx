import { navigate } from "astro:transitions/client";
import type { ReactNode } from "react";
import { RootProvider } from "fumadocs-ui/provider/astro";

export interface ProviderProps {
    /** `Astro.url.pathname` */
    pathname: string;
    /** `Astro.params` */
    params: Record<string, string | undefined>;
    children?: ReactNode;
}

export function Provider({ pathname, params, children }: ProviderProps) {
    return (
        <RootProvider
            pathname={pathname}
            params={params}
            navigate={navigate}
            // The site's header has the search (site-search.svelte).
            search={{ enabled: false }}
            theme={{ defaultTheme: "dark" }}
        >
            {children}
        </RootProvider>
    );
}
